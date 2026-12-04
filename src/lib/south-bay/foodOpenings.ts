import openingsJson from "../../data/south-bay/scc-food-openings.json";
import { CITY_MAP } from "./cities";

export interface FoodOpening {
  id: string;
  name: string;
  address: string | null;
  cityId: string | null;
  cityName: string;
  date?: string | null;
  inspectionDate?: string | null;
  status: "opened" | "inspection-complete" | "coming-soon";
  blurb?: string | null;
  photoRef?: string | null;
  image?: string | null;
}

const data = openingsJson as {
  generatedAt?: string;
  opened?: FoodOpening[];
  inspections?: FoodOpening[];
  comingSoon?: FoodOpening[];
};

export const foodOpeningsUpdatedAt = data.generatedAt;

export const foodOpeningGroups = [
  { id: "opened", tone: "open", heading: "Verified openings", rows: data.opened },
  { id: "inspections", tone: "inspection", heading: "Recent final inspections", rows: data.inspections },
  { id: "coming-soon", tone: "soon", heading: "Coming soon", rows: data.comingSoon },
].map((group) => ({ ...group, rows: (group.rows ?? []).filter((row) => row.name?.trim()) }));

export function foodCityName(cityId?: string | null, fallback?: string | null): string {
  return (cityId && CITY_MAP[cityId as keyof typeof CITY_MAP]?.name) ||
    (fallback ?? "").toLowerCase().replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

const cityNames = new Map<string, string>();
for (const { rows } of foodOpeningGroups) {
  for (const row of rows) {
    if (row.cityId) cityNames.set(row.cityId, foodCityName(row.cityId, row.cityName));
  }
}

export const foodOpeningCities = [...cityNames].sort((a, b) => a[1].localeCompare(b[1], "en-US"));

export function foodMapsHref(name: string, address?: string | null, city?: string): string {
  const query = [name, address, city, "CA"].filter(Boolean).join(" ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

const genericWords = new Set(["a", "an", "and", "the", "food", "business", "spot", "venue", "shop", "focused"]);

function descriptionWords(text: string): string[] {
  return (text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").match(/[\p{L}\d]+/gu) ?? [])
    .map((word) => word.replace(/([^s])s$/, "$1"));
}

// The generator often gives a business type followed by the street and city.
// Both lists already show the location, so only keep details the name and
// address don't supply. Leave fuller, editorial descriptions intact.
export function tileBlurb(name: string, blurb?: string | null): string | null {
  const text = blurb?.trim().replace(/\bSan Jose\b/g, "San José");
  if (!text) return null;

  const located = /^(?:County records show plans for (?:an? )?)?(.{2,55}?)\s+(?:planned\s+)?(?:on|at)\s+.+?\s+in\s+[\p{L} .’'-]+\.?$/u.exec(text);
  if (!located) return text;

  const kind = located[1].trim();
  if (/^(?:restaurant|kitchen business)$/i.test(kind)) return null;
  const nameWords = new Set(descriptionWords(name));
  const detail = descriptionWords(kind).filter((word) => !genericWords.has(word));
  if (detail.every((word) => nameWords.has(word))) return null;
  return kind.charAt(0).toUpperCase() + kind.slice(1);
}

// A filed date is a calendar date. Keep the same day across time zones.
export function foodShortDate(iso?: string | null): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isFinite(date.getTime()) ? shortDateUtc.format(date) : "";
}

export function foodSnapshotDate(iso?: string | null): string {
  const timestamp = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(timestamp) ? shortDatePt.format(timestamp) : "";
}

const shortDateUtc = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
const shortDatePt = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric" });
