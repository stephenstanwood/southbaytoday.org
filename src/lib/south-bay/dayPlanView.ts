import { useEffect, useRef, useState } from "react";
import {
  BUCKET_PASSED_AFTER_HOUR, inferBucketFromTimeBlock, isBucket, type Bucket,
} from "./buckets";
import { filterAtomicPairCards } from "./dayPlanPairs";
import { selectDatedDefaultPlan } from "./defaultPlanSelection.mjs";
import { addDaysIso, parseMinutes, ptMinutesNow } from "./timeHelpers";
import { todayPT } from "./useTodayPT";
import type { City } from "./types";

export type DayPlanCard = {
  id: string;
  name: string;
  category: string;
  city: string;
  address: string;
  bucket?: Bucket | null;
  eventTime?: string | null;
  eventEndTime?: string | null;
  timeBlock: string;
  blurb: string;
  why?: string;
  url?: string | null;
  eventPageUrl?: string | null;
  mapsUrl?: string | null;
  cost?: string | null;
  costNote?: string | null;
  photoRef?: string | null;
  image?: string | null;
  venue?: string | null;
  source: "event" | "place";
  role?: "pillar" | "paired-meal" | null;
  pairedWithId?: string | null;
  pairDistanceMiles?: number | null;
  pairLocationPrecision?: "exact" | "venue" | "city" | null;
};

export type ViewPlan = {
  cards: DayPlanCard[];
  city: string;
  weather: string | null;
  planDate: string;
};

export type PlanClock = { todayIso: string; minutes: number };

export function readPlanClock(): PlanClock {
  const now = new Date();
  return { todayIso: todayPT(now), minutes: ptMinutesNow(now) };
}

export function useDayPlanClock(buildDayPt: string): PlanClock {
  const [clock, setClock] = useState<PlanClock>({ todayIso: buildDayPt, minutes: 0 });
  useEffect(() => {
    const update = () => {
      const next = readPlanClock();
      setClock((current) => current.todayIso === next.todayIso && current.minutes === next.minutes ? current : next);
    };
    update();
    const timer = window.setInterval(update, 30_000);
    window.addEventListener("focus", update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  return clock;
}

export function planTargetDate(clock: PlanClock, kids: boolean): string {
  return clock.minutes >= (kids ? 18 : 20) * 60
    ? addDaysIso(clock.todayIso, 1) : clock.todayIso;
}

/** Card layout order for Home and city pages. Selection stays pillar-first. */
export const PLAN_DISPLAY_BUCKETS: readonly Bucket[] = [
  "breakfast", "morning", "lunch", "afternoon", "dinner", "evening",
];

export function bucketForPlanCard(card: DayPlanCard): Bucket | null {
  return isBucket(card.bucket) ? card.bucket : inferBucketFromTimeBlock(card.timeBlock, card.category);
}

function clockMinutes(time: string | null | undefined): number | null {
  if (!time) return null;
  const mil = time.match(/^(\d{1,2}):(\d{2})$/);
  return mil ? Number(mil[1]) * 60 + Number(mil[2]) : parseMinutes(time);
}

/** Hide passed buckets and ended events, always retiring a whole pair. */
export function cardsStillAhead(plan: ViewPlan, clock: PlanClock): DayPlanCard[] {
  if (plan.planDate < clock.todayIso) return [];
  if (plan.planDate > clock.todayIso) return plan.cards;
  const rejected = new Set<string>();
  for (const card of plan.cards) {
    const bucket = bucketForPlanCard(card);
    if (bucket && clock.minutes >= BUCKET_PASSED_AFTER_HOUR[bucket] * 60) {
      rejected.add(card.id);
      continue;
    }
    const start = card.source === "event" ? clockMinutes(card.eventTime) : null;
    if (start === null) continue;
    const end = clockMinutes(card.eventEndTime) ?? start + 180;
    const endMinutes = end < start ? end + 24 * 60 : end;
    if (clock.minutes > endMinutes + 30) rejected.add(card.id);
  }
  return filterAtomicPairCards(plan.cards, rejected);
}

const STORAGE_KEY = "sbt-prefs";

function readKids(): boolean {
  try { return Boolean(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}")?.kids); }
  catch { return false; }
}

export { readKids as readDayPlanKidsPreference };

function writeKids(kids: boolean) {
  let stored = {};
  try { stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}"); }
  catch { /* Malformed data can be replaced with the current preference. */ }
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...stored, kids })); }
  catch { /* Preferences remain available for this visit. */ }
}

type ReshuffleState = {
  key: string;
  pending?: boolean;
  plan?: ViewPlan;
  error?: string;
};

export function useDayPlan({
  city, scope, defaults, clock,
}: {
  city: City;
  scope: "regional" | "city";
  defaults: Record<string, ViewPlan>;
  clock: PlanClock;
}) {
  const [kids, setKids] = useState(false);
  const [reshuffle, setReshuffle] = useState<ReshuffleState | null>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    setKids(readKids());
    const update = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) {
        request.current?.abort();
        setReshuffle(null);
        setKids(readKids());
      }
    };
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener("storage", update);
      request.current?.abort();
    };
  }, []);

  const planDate = planTargetDate(clock, kids);
  const keyFor = (date: string) => `${city}:${kids}:${date}`;
  const current = reshuffle?.key === keyFor(planDate) ? reshuffle : null;
  const plan = current?.plan ?? selectDatedDefaultPlan(defaults, planDate, { kids }) as ViewPlan | null;

  async function reshufflePlan() {
    if (current?.pending) return;
    const clickClock = readPlanClock();
    const date = planTargetDate(clickClock, kids);
    const key = keyFor(date);
    const minutes = date > clickClock.todayIso ? 9 * 60 : clickClock.minutes;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setReshuffle({ key, pending: true, plan: current?.plan });
    try {
      const response = await fetch("/api/plan-day", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          city, scope, kids, planDate: date, noCache: true,
          currentHour: Math.floor(minutes / 60), currentMinute: minutes % 60,
        }),
      });
      const next = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(next?.cards)) {
        throw new Error(next?.error || "Try reshuffling again.");
      }
      if (!controller.signal.aborted) setReshuffle({ key, plan: next });
    } catch (error) {
      if (!controller.signal.aborted) {
        setReshuffle({ key, plan: current?.plan, error: error instanceof Error ? error.message : "Try reshuffling again." });
      }
    }
  }

  function changeAudience(next: boolean) {
    if (next === kids) return;
    request.current?.abort();
    setReshuffle(null);
    writeKids(next);
    setKids(next);
  }

  return {
    kids, plan, planDate, changeAudience, reshufflePlan,
    loading: Boolean(current?.pending), error: current?.error,
    cards: plan ? cardsStillAhead(plan, clock) : [],
    isTomorrow: planDate > clock.todayIso,
  };
}
