export const prerender = false;

// ---------------------------------------------------------------------------
// POST /api/share-plan — save a day plan and return a shareable URL
// GET  /api/share-plan?id=abc123 — retrieve a saved plan
// ---------------------------------------------------------------------------
import type { APIRoute } from "astro";
import { errJson, okJson } from "../../lib/apiHelpers";
import { rateLimit, rateLimitResponse } from "../../lib/rateLimit";
import { canonicalizePlanCards } from "../../lib/south-bay/canonicalizeCard.mjs";
import {
  DAY_PLAN_SELECTION_MODEL,
  MEAL_PAIR_MAX_MILES,
  dayPlanPairingIssues,
} from "../../lib/south-bay/dayPlanPairs";
import { readSharedPlan, saveReaderPlan } from "../../lib/south-bay/sharedPlanStore.server";

interface SharedPlanCard {
  id: string;
  name: string;
  category: string;
  city: string;
  address: string;
  timeBlock: string;
  blurb: string;
  why: string;
  url?: string | null;
  mapsUrl?: string | null;
  cost?: string | null;
  costNote?: string | null;
  photoRef?: string | null;
  venue?: string | null;
  source: "event" | "place";
  bucket?: "breakfast" | "morning" | "lunch" | "afternoon" | "dinner" | "evening" | null;
  role?: "pillar" | "paired-meal" | null;
  pairedWithId?: string | null;
  pairDistanceMiles?: number | null;
  pairLocationPrecision?: "exact" | "venue" | "city" | null;
  interestingChain?: boolean;
  chainInterestReasons?: string[];
}

interface SharedPlan {
  cards: SharedPlanCard[];
  city: string;
  kids: boolean;
  weather: string | null;
  planDate?: string;
  createdAt: string;
  selectionModel?: string;
  mealPairMaxMiles?: number;
}

function generateId(): string {
  // 8 bytes (16 hex chars) — 4 bytes left only ~4B IDs, brute-forceable as the
  // plan store grows. 8 bytes makes guessing a valid plan URL infeasible.
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (!rateLimit(clientAddress, 5)) return rateLimitResponse();

  let body: { cards: SharedPlanCard[]; city: string; kids: boolean; weather: string | null; planDate?: string };
  try {
    const json = await request.text();
    if (json.length > 96 * 1024) return errJson("Plan is too large", 413);
    body = JSON.parse(json);
  } catch {
    return errJson("Invalid JSON body", 400);
  }

  if (!Array.isArray(body?.cards) || !body.cards.length || typeof body.city !== "string" || !body.city.trim()) {
    return errJson("Missing cards or city", 400);
  }

  const cards: SharedPlanCard[] = canonicalizePlanCards(body.cards.slice(0, 10)) as SharedPlanCard[];
  if (!cards.length) return errJson("No renderable cards", 400);

  const id = generateId();
  const isPillarPairPlan = dayPlanPairingIssues(cards).length === 0;
  const plan: SharedPlan = {
    cards,
    city: body.city,
    kids: body.kids === true,
    weather: typeof body.weather === "string" ? body.weather : null,
    planDate: typeof body.planDate === "string" ? body.planDate : undefined,
    createdAt: new Date().toISOString(),
    ...(isPillarPairPlan ? {
      selectionModel: DAY_PLAN_SELECTION_MODEL,
      mealPairMaxMiles: MEAL_PAIR_MAX_MILES,
    } : {}),
  };

  try {
    await saveReaderPlan(id, plan);
  } catch {
    return errJson("Could not save this plan. Please try again.", 503);
  }

  const baseUrl = import.meta.env.SITE || "https://southbaytoday.org";
  return okJson({ id, url: `${baseUrl}/plan/${id}` });
};

export const GET: APIRoute = async ({ url }) => {
  const id = url.searchParams.get("id");
  if (!id) return errJson("Missing id parameter", 400);

  try {
    const plan = await readSharedPlan(id);
    return plan ? okJson(plan) : errJson("Plan not found", 404);
  } catch {
    return errJson("Plan storage is temporarily unavailable", 503);
  }
};
