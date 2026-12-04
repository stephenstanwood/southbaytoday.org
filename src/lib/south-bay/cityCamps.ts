// ---------------------------------------------------------------------------
// South Bay Today — city-page camp pointer
// ---------------------------------------------------------------------------
// City pages link to the sourced camp list and show the next summer's dates
// and most common interests without sending the camp snapshot to the island.
//
// Build-time only: src/pages/city/[slug].astro calls this through
// cityPageData.ts, so the camp data never ships to the browser.

import { CITY_GROUPS, LATEST_SEASON, cityHref } from "./campFinder";
import { isSummerCamp, rankedTopics } from "./campPages";

export type CityCamps = {
  count: number;
  href: string;
  season: number;
  posted: number;
  topics: string[];
  summer: boolean;
} | null;

/** How many sourced camp programs sit in `cityId`, and where they're listed. */
export function campsForCity(cityId: string): CityCamps {
  const all = CITY_GROUPS.find((group) => group.slug === cityId)?.programs ?? [];
  if (!all.length) return null;
  const summer = all.filter(isSummerCamp);
  const programs = summer.length ? summer : all;
  const current = programs.filter((p) => p.season === LATEST_SEASON && p.sessions.length > 0);
  const href = cityHref(cityId);
  return {
    count: programs.length,
    href: !summer.length && href.includes("?") ? href + "&term=breaks" : href,
    posted: current.length,
    season: LATEST_SEASON,
    topics: rankedTopics(current).slice(0, 3).map((topic) => topic.name),
    summer: summer.length > 0,
  };
}
