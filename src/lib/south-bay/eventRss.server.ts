import { publishedEventListings } from "./eventPermalinks";
import { isDatedEvent, type EventPageRecord } from "./eventPagePool";
import { addDaysIso } from "./timeHelpers";
import { CITIES, type CityConfig } from "./cities";
import { parseClockTime } from "./calendarLink";
import { ptOffsetForDate } from "./eventSchema";

const SITE = "https://southbaytoday.org";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function rfc822(date: string, hh: number, mm: number): string {
  // "Sat, 13 Jun 2026 06:00:00 -0700" — explicit PT offset for that date.
  const d = new Date(`${date}T12:00:00Z`);
  const wd = d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short" });
  const mon = d.toLocaleDateString("en-US", { timeZone: "UTC", month: "short" });
  const day = d.toLocaleDateString("en-US", { timeZone: "UTC", day: "2-digit" });
  const year = d.toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric" });
  const offset = ptOffsetForDate(date).replace(":", "");
  const p2 = (n: number) => String(n).padStart(2, "0");
  return `${wd}, ${day} ${mon} ${year} ${p2(hh)}:${p2(mm)}:00 ${offset}`;
}

export function eventRss(city?: CityConfig): Response {
  const cityNames = new Map<string, string>(CITIES.map((c) => [c.id as string, c.name]));
  const region = city?.name ?? "the South Bay";
  const feedPath = city ? `/city/${city.id}/rss.xml` : "/rss.xml";

  const todayPt = new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  const horizonPt = addDaysIso(todayPt, 6);

  const byDate = new Map<string, (EventPageRecord & { slug: string })[]>();
  for (const [slug, e] of publishedEventListings(todayPt).bySlug) {
    if (!e.date || !isDatedEvent(e) || e.date < todayPt || e.date > horizonPt) continue;
    if (city && city.id !== e.city) continue;
    if (!byDate.has(e.date)) byDate.set(e.date, []);
    byDate.get(e.date)!.push({ ...e, slug });
  }

  const items = [...byDate.keys()]
    .sort()
    .map((date) => {
      const events = byDate
        .get(date)!
        .slice()
        .sort((a, b) => {
          const ta = parseClockTime(a.time);
          const tb = parseClockTime(b.time);
          return (ta ? ta.h * 60 + ta.m : 1441) - (tb ? tb.h * 60 + tb.m : 1441);
        });
      const dayLabel = new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
        timeZone: "UTC",
        weekday: "long",
        month: "long",
        day: "numeric",
      });
      const lines = events
        .slice(0, 12)
        .map((e) => {
          const where = [e.venue, e.city ? cityNames.get(e.city) : null].filter(Boolean).join(", ");
          const link = `${SITE}/event/${e.slug}`;
          return `<li>${esc(e.timeNotice || e.time || "Timed entry")} — <a href="${esc(link)}">${esc(e.title ?? "")}</a>${where ? ` (${esc(where)})` : ""}</li>`;
        })
        .join("");
      const more = events.length > 12 ? `<p>…and ${events.length - 12} more on the full listing.</p>` : "";
      const url = city ? `${SITE}/events?city=${city.id}&amp;date=${date}` : `${SITE}/events/${date}`;
      return `    <item>
      <title>${esc(`${dayLabel} — ${events.length} ${events.length === 1 ? "event" : "events"} in ${region}`)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${rfc822(date, 6, 0)}</pubDate>
      <description><![CDATA[<ul>${lines}</ul>${more}]]></description>
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>The South Bay Today — Events in ${esc(region)}</title>
    <link>${SITE}${city ? `/city/${city.id}` : "/events"}</link>
    <atom:link href="${SITE}${feedPath}" rel="self" type="application/rss+xml" />
    <description>Daily event listings for ${esc(region)}.</description>
    <language>en-us</language>
    <lastBuildDate>${rfc822(todayPt, 6, 0)}</lastBuildDate>
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
