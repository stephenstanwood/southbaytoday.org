import defaultPlans from "../../data/south-bay/default-plans.json";
import weekendPicks from "../../data/south-bay/weekend-picks.json";
import { eventPermalink } from "./eventPermalinks";

/** Send only the handful of URLs the Home island can render. */
export function homePlanEventLinks(todayPt: string): Record<string, string> {
  const links: Record<string, string> = {};
  for (const pick of weekendPicks.picks) {
    const href = eventPermalink(pick, todayPt);
    if (href) links[`event:${pick.id}`] = href;
  }
  for (const plan of Object.values(defaultPlans.plans)) {
    for (const card of plan.cards) {
      if (card.source !== "event") continue;
      const id = card.id.replace(/^event:/, "");
      const href = eventPermalink({ id, date: plan.planDate }, todayPt) ?? eventPermalink({ id }, todayPt);
      if (href) links[card.id] = href;
    }
  }
  return links;
}
