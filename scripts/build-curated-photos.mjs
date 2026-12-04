#!/usr/bin/env node
/**
 * Update the published scenic pool from local review votes.
 * New approvals need a verified city and the exact license in photo-data.json.
 * Existing entries keep their reviewed captions, credits, city tags and thumbnails.
 * Add permanent removals to blocked-photos.mjs.
 * Run with --check to verify the published pool without local review files.
 */

import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CITIES, cityHasDayPlan } from "../src/lib/south-bay/cities.ts";
import { BLOCKED_IDS } from "./blocked-photos.mjs";
import { writeFileAtomic } from "./lib/io.mjs";

const dataPath = new URL("../photo-data.json", import.meta.url);
const votesPath = new URL("../photo-votes.json", import.meta.url);
const outPath = new URL("../src/data/south-bay/curated-photos.json", import.meta.url);
const cities = CITIES.filter(({ id }) => cityHasDayPlan(id)).map(({ id }) => id);
const minimumPerCity = 8;

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function checkPhotos(photos) {
  const counts = new Map(cities.map(city => [city, 0]));
  const ids = new Set();
  const thumbnails = new Set();
  const originals = new Set();
  for (const photo of photos) {
    if (!counts.has(photo.city)) throw new Error(`${photo.id}: invalid scenic photo city`);
    if (!photo.id || BLOCKED_IDS.has(photo.id)) throw new Error(`${photo.id}: invalid or blocked photo ID`);
    if (ids.has(photo.id) || thumbnails.has(photo.thumb) || originals.has(photo.photoPage)) {
      throw new Error(`${photo.id}: duplicate scenic photo`);
    }
    if (!photo.title?.trim() || !photo.photographer?.trim() || !photo.source?.trim() ||
        !/^(?:CC BY(?:-SA)? [2-4]\.\d|CC0|Public domain|Unsplash)$/.test(photo.license) ||
        ![photo.photoPage, photo.licenseUrl, photo.full].every(url => /^https:\/\//.test(url))) {
      throw new Error(`${photo.id}: incomplete photo credit or unsupported reuse license`);
    }
    if (/^\/images\/scenic\/[\w-]+\.webp$/.test(photo.thumb)) {
      if (!existsSync(new URL(`../public${photo.thumb}`, import.meta.url))) {
        throw new Error(`${photo.id}: missing thumbnail ${photo.thumb}`);
      }
    } else if (!/^https:\/\//.test(photo.thumb)) {
      throw new Error(`${photo.id}: invalid thumbnail URL`);
    }
    ids.add(photo.id);
    thumbnails.add(photo.thumb);
    originals.add(photo.photoPage);
    counts.set(photo.city, counts.get(photo.city) + 1);
  }

  const thin = [...counts].filter(([, count]) => count < minimumPerCity);
  if (thin.length) {
    throw new Error(`Need at least ${minimumPerCity} scenic photos per city: ${thin.map(([city, count]) => `${city} (${count})`).join(", ")}`);
  }
}

const { photos: published } = readJson(outPath);
if (process.argv.includes("--check")) {
  checkPhotos(published);
  console.log(`${published.length} credited scenic photos across ${cities.length} cities`);
} else {
  if (!existsSync(dataPath) || !existsSync(votesPath)) {
    throw new Error("Need photo-data.json and photo-votes.json to apply new votes. Use --check to verify the published pool.");
  }
  const votes = readJson(votesPath);
  const approved = new Set(votes.approved ?? []);
  const rejected = new Set(votes.rejected ?? []);
  // Local votes may predate the published curation. Only the shared blocklist
  // can remove published photos when applying votes from a laptop.
  const photos = published.filter(photo => !BLOCKED_IDS.has(photo.id));
  const publishedIds = new Set(published.map(photo => photo.id));
  let unverified = 0;

  for (const photo of readJson(dataPath)) {
    if (!approved.has(photo.id) || rejected.has(photo.id) || BLOCKED_IDS.has(photo.id) ||
        publishedIds.has(photo.id)) continue;
    if (!photo.city || !photo.licenseUrl) {
      unverified++;
      continue;
    }
    const { id, thumb, full, title, photographer, photoPage, license, licenseUrl, source, city } = photo;
    photos.push({ id, thumb, full, title, photographer, photoPage, license, licenseUrl, source, city });
  }

  checkPhotos(photos);
  photos.sort((a, b) => a.city.localeCompare(b.city) || a.id.localeCompare(b.id));
  writeFileAtomic(fileURLToPath(outPath), JSON.stringify({ photos }, null, 2) + "\n");
  console.log(`${photos.length} scenic photos written. ${unverified} approvals still need a verified city or license URL.`);
}
