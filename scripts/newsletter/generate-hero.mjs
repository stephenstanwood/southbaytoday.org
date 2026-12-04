#!/usr/bin/env node
// ---------------------------------------------------------------------------
// Newsletter day-plan hero poster (Recraft)
// ---------------------------------------------------------------------------
// Recraft supplies the artwork. We typeset the day's picks on a solid panel so
// their contrast and spelling are independent of the generated illustration.
//
// Writes { date, imageUrl, imageStyle, imagePrompt, generatedAt } to
// newsletter-hero.json (gitignored runtime state, lives on the Mini). lib.mjs
// reads it for the hero; on any failure the newsletter falls back to the first
// day-plan card's photo, so a miss never blocks the send.
//
// Idempotent: skips if the date's hero already exists (use --force to override).
//
//   node scripts/newsletter/generate-hero.mjs [YYYY-MM-DD] [--force]
// ---------------------------------------------------------------------------

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { loadEnvLocal } from "../lib/env.mjs";
import { DATA_DIR } from "../lib/paths.mjs";
import { writeFileAtomic } from "../lib/io.mjs";
import { todayPT } from "../lib/dates.mjs";
import { selectDatedDefaultPlan } from "../../src/lib/south-bay/defaultPlanSelection.mjs";
import { escapeUTF8 } from "entities";
import sharp from "sharp";

loadEnvLocal();

const HERO_PATH = join(DATA_DIR, "newsletter-hero.json");
const POSTER_WIDTH = 896;
const INSET = 52;
const TEXT_WIDTH = POSTER_WIDTH - INSET * 2;
const PAPER = "#ffffff";
const INK = "#13072f";
const SUBTITLE_INK = "#52466a";
const PILLAR_PAIRS = [["morning", "breakfast"], ["afternoon", "lunch"], ["evening", "dinner"]];

function titleCaseSlug(slug) {
  return String(slug || "").replace(/(^|-)([a-z])/g, (_, separator, char) => `${separator ? " " : ""}${char.toUpperCase()}`);
}

function cardLine(card) {
  const city = card.locality || (card.city === "san-jose" ? "San José" : titleCaseSlug(card.city));
  return [card.name, city].filter(Boolean).join(" · ");
}

function heroStops(cards) {
  const byBucket = new Map(cards.map((card) => [card.bucket, card]));
  if (!PILLAR_PAIRS.every(([pillar, meal]) => byBucket.has(pillar) && byBucket.has(meal))) {
    return cards.map((card) => ({ label: card.timeBlock?.split(" - ")[0] || titleCaseSlug(card.bucket) || "Idea", name: cardLine(card) }));
  }
  return PILLAR_PAIRS.map(([pillar, meal]) => ({
    label: titleCaseSlug(pillar),
    name: cardLine(byBucket.get(pillar)),
    companion: `${titleCaseSlug(meal)} nearby · ${cardLine(byBucket.get(meal))}`,
  }));
}

export async function renderNewsletterHero(artwork, plan, date) {
  const day = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
  const layers = [];
  let top = 42;
  async function addText(value, font, color = INK) {
    const { data, info } = await sharp({ text: {
      text: `<span foreground="${color}">${escapeUTF8(value)}</span>`,
      font, width: TEXT_WIDTH, wrap: "word-char", rgba: true,
    } }).png().toBuffer({ resolveWithObject: true });
    layers.push({ input: data, left: INSET, top });
    top += info.height;
  }

  await addText(`${day} in the South Bay`, "Serif Bold 62");
  top += 32;
  const artworkHeight = 285;
  const illustration = await sharp(artwork).resize(POSTER_WIDTH, artworkHeight, { fit: "cover" }).png().toBuffer();
  layers.push({ input: illustration, left: 0, top });
  top += artworkHeight + 34;

  for (const { label, name, companion } of heroStops(plan.cards)) {
    await addText(label, "Sans Bold 34", SUBTITLE_INK);
    top += 6;
    await addText(name, "Sans Bold 40");
    if (companion) {
      top += 8;
      await addText(companion, "Sans 35", SUBTITLE_INK);
    }
    top += 30;
  }
  await addText("southbaytoday.org", "Sans Bold 30", SUBTITLE_INK);

  // Older email clients that cannot display WebP can still show this poster.
  return sharp({ create: { width: POSTER_WIDTH, height: top + 42, channels: 3, background: PAPER } })
    .composite(layers).jpeg({ quality: 90, chromaSubsampling: "4:4:4" }).toBuffer();
}

/**
 * Generate (and Blob-host) the day-plan hero poster for `date`.
 * @returns {Promise<{date,imageUrl,imageStyle,imagePrompt,generatedAt}|null>}
 */
export async function generateNewsletterHero(date, { force = false } = {}) {
  if (!force && existsSync(HERO_PATH)) {
    try {
      const existing = JSON.parse(readFileSync(HERO_PATH, "utf8"));
      if (existing.date === date && existing.imageUrl) {
        console.log(`newsletter hero: ${date} already generated — skipping (use --force to regen)`);
        return existing;
      }
    } catch { /* unreadable → regenerate */ }
  }

  let plans;
  try {
    plans = JSON.parse(readFileSync(join(DATA_DIR, "default-plans.json"), "utf8"));
  } catch (err) {
    console.warn(`newsletter hero: default-plans unavailable (${err.message}) — skipping`);
    return null;
  }
  const plan = selectDatedDefaultPlan(plans.plans, date);
  if (!plan) {
    console.warn(`newsletter hero: no adults day plan for ${date} — skipping`);
    return null;
  }

  // Heavy machinery imported lazily so importing this module stays cheap.
  const { pickStyle, assertOriginalStyleDirection, ORIGINAL_POSTER_ART_RULE, APPROVED_STYLES } = await import("../social/lib/poster-styles.mjs");
  const { generateRecraftImage } = await import("../social/lib/recraft.mjs");

  let style;
  try {
    // The morning email is generated unattended, so it stays inside the
    // human-reviewed pool. Experimental directions belong in a review loop;
    // one named-publisher experiment previously induced a lookalike logo.
    style = await pickStyle({ novelRate: 0 });
  } catch (err) {
    console.warn(`newsletter hero: pickStyle failed (${err.message}) — using default style`);
    style = APPROVED_STYLES[0];
  }

  const prompt = `Draw an original, wide landscape illustration for a local Santa Clara County day guide. Use a few recognizable details inspired by these activities: ${heroStops(plan.cards).map(({ name }) => name).join("; ")}. Keep the main scene centered for a wide crop. Use the colors, shapes and textures of this art direction: ${assertOriginalStyleDirection(style.style)}\n${ORIGINAL_POSTER_ART_RULE}\nThe illustration will sit between separately printed text panels. Do not draw words, numbers, logos, lettering, signs, or a poster layout. Fill the whole frame with artwork.`;
  console.log(`🎨 newsletter hero: generating day-plan poster (style: ${style.id})...`);
  const { buffer } = await generateRecraftImage({ prompt, size: "16:9", colors: style.colors || undefined });

  const jpeg = await renderNewsletterHero(buffer, plan, date);
  const { put } = await import("@vercel/blob");
  const pathname = `posters/newsletter-${date}-${Date.now()}.jpg`;
  const { url } = await put(pathname, jpeg, {
    access: "public",
    contentType: "image/jpeg",
    allowOverwrite: true,
    token: process.env.BLOB_READ_WRITE_TOKEN,
  });

  const hero = {
    date,
    imageUrl: url,
    imageStyle: style.id,
    imagePrompt: prompt,
    generatedAt: new Date().toISOString(),
  };
  writeFileAtomic(HERO_PATH, JSON.stringify(hero, null, 2) + "\n");
  console.log(`✅ newsletter hero → ${url}`);
  return hero;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const date = process.argv.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a)) || todayPT();
  const force = process.argv.includes("--force");
  generateNewsletterHero(date, { force }).catch((err) => {
    console.error(`newsletter hero gen failed: ${err.message}`);
    process.exit(1);
  });
}
