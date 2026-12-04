import { EVENT_CATEGORIES, type EventCategory } from "../../data/south-bay/events-data";
import { CITIES } from "./cities";
import { NAMED_HOLIDAYS } from "./holidays";
import type { City } from "./types";

export interface EventFilters {
  query: string;
  category: EventCategory | "all";
  /** null means every city; an empty array means none. */
  cities: City[] | null;
  date: string | null;
  /** null leaves the day planner's saved audience preference in effect. */
  kids: boolean | null;
  free: boolean;
  recent: boolean;
  mode: "day" | "tonight" | "weekend" | "live";
  holiday: string | null;
}

export const DEFAULT_EVENT_FILTERS: EventFilters = {
  query: "",
  category: "all",
  cities: null,
  date: null,
  kids: null,
  free: false,
  recent: false,
  mode: "day",
  holiday: null,
};

const FILTER_KEYS = ["q", "category", "city", "date", "kids", "free", "new", "tonight", "weekend", "live", "holiday"];

function isCalendarDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(`${value}T`);
}

export function readEventFilters(params: URLSearchParams): EventFilters {
  const category = EVENT_CATEGORIES.find((item) => item.id === params.get("category"))?.id ?? "all";
  const requestedCities = params.getAll("city").flatMap((value) => value.split(","));
  const cities = CITIES.filter((city) => requestedCities.includes(city.id)).map((city) => city.id);
  const flag = (name: string) => ["", "1", "true"].includes(params.get(name) ?? "0");
  const date = params.get("date");
  const holiday = NAMED_HOLIDAYS.find((item) => item.id === params.get("holiday"))?.id ?? null;
  return {
    query: params.get("q")?.trim() ?? "",
    category,
    cities: cities.length > 0 && cities.length < CITIES.length ? cities
      : cities.length === 0 && requestedCities.includes("none") ? [] : null,
    date: isCalendarDate(date) ? date : null,
    kids: params.has("kids") ? flag("kids") : null,
    free: flag("free"),
    recent: flag("new"),
    mode: flag("live") ? "live" : flag("tonight") ? "tonight" : flag("weekend") ? "weekend" : "day",
    holiday,
  };
}

export function writeEventFilters(params: URLSearchParams, filters: EventFilters): void {
  for (const key of FILTER_KEYS) params.delete(key);
  if (filters.query) params.set("q", filters.query);
  if (filters.category !== "all") params.set("category", filters.category);
  if (filters.cities !== null) {
    for (const city of filters.cities.length ? filters.cities : ["none"]) params.append("city", city);
  }
  if (filters.date) params.set("date", filters.date);
  if (filters.kids !== null) params.set("kids", filters.kids ? "1" : "0");
  if (filters.free) params.set("free", "1");
  if (filters.recent) params.set("new", "1");
  if (filters.mode !== "day") params.set(filters.mode, "1");
  if (filters.holiday) params.set("holiday", filters.holiday);
}
