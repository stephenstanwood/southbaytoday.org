import { CITIES } from "./cities";
import { LATEST_SEASON, ageSpan, countPosted, priceRangeFor, type Program } from "./campFinder";
import { TOPIC_LABELS, formatPriceRange, type PricePer } from "./campFormat";

export const CAMPS_ORIGIN = "https://southbaytoday.org";
export const CAMPS_OG_IMAGE = CAMPS_ORIGIN + "/og/og-camps.jpg";

// Field citations can point to a brochure or registration vendor. Use the
// organizer's own site and check any additional registration landing directly.
const eventSources = new Map<string, { organizerUrl: string; registrationPage?: string }>([
  ["lifetime-activities", { organizerUrl: "https://www.lifetimeactivities.com/" }],
  ["ramon-moreno-school-of-ballet", {
    organizerUrl: "https://www.ramonmorenoballet.com/",
    registrationPage: "https://www.ramonmorenoballet.com/winter-intensive",
  }],
  ["stanford-men-s-soccer", {
    organizerUrl: "https://gostanford.com/sports/mens-soccer",
    // Stanford Athletics links to the camp's Teamworks store from its Winter ID Clinic announcement.
    registrationPage: "https://stanfordmenssoccercamps.totalcamps.com/shop/product/714344",
  }],
]);

export const CAMP_TERM_LABELS = {
  summer: "Summer",
  "winter-break": "Winter break",
  "spring-break": "Spring break",
  "in-service": "School days off",
};

export const isSummerCamp = (p: Program) => !p.term || p.term === "summer";

export function campCityGuide(slug: string) {
  return CITIES.some((city) => city.id === slug) ? "/city/" + slug : null;
}

export function campListArt(programs: Program[]) {
  return rankedTopics(programs)[0]?.slug ?? "general";
}

export function rankedTopics(programs: Program[]) {
  const counts = new Map<string, number>();
  for (const p of programs) {
    for (const topic of p.topics) {
      if (TOPIC_LABELS[topic]) counts.set(topic, (counts.get(topic) ?? 0) + 1);
    }
  }
  return [...counts].map(([slug, count]) => ({ slug, count, name: TOPIC_LABELS[slug] }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function campListStats(programs: Program[]) {
  const current = programs.filter((p) => p.season === LATEST_SEASON);
  const prices = new Map<PricePer, { min: number; max: number; count: number }>();
  for (const p of current) {
    const range = priceRangeFor(p);
    if (!range) continue;
    const [min, max, per] = range;
    const previous = prices.get(per);
    prices.set(per, {
      min: Math.min(previous?.min ?? min, min),
      max: Math.max(previous?.max ?? max, max),
      count: (previous?.count ?? 0) + 1,
    });
  }
  // Report one comparable range. A two-week session is a different unit from a week.
  const mostCommon = [...prices].sort((a, b) => b[1].count - a[1].count)[0];
  const [unit, range] = mostCommon ?? [];
  const price = unit && range
    ? range.min === 0 && range.max > 0
      ? "Free to " + formatPriceRange([range.max, range.max, unit])
      : formatPriceRange([range.min, range.max, unit])
    : null;
  return {
    posted: countPosted(programs),
    price,
    ages: ageSpan(programs),
    aid: programs.filter((p) => p.financialAid === "yes").length,
  };
}

type Crumb = { name: string; path: string };

function breadcrumb(crumbs: Crumb[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Summer camps", path: "/camps" }, ...crumbs].map((crumb, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: crumb.name,
      item: CAMPS_ORIGIN + crumb.path,
    })),
  };
}

function campJsonLd(nodes: object[]) {
  return JSON.stringify({ "@context": "https://schema.org", "@graph": nodes }).replace(/</g, "\\u003c");
}

export function campListJsonLd(heading: string, path: string, programs: Program[]) {
  const items = [...new Map(programs.map((p) => [p.id, p])).values()];
  return campJsonLd([
    breadcrumb([{ name: heading, path }]),
    {
      "@type": "ItemList",
      name: heading,
      numberOfItems: items.length,
      itemListElement: items.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: p.name,
        url: CAMPS_ORIGIN + "/camps/" + p.id,
      })),
    },
  ]);
}

export function campProgramJsonLd(p: Program, cityPath: string, description: string, registrationHref?: string) {
  const url = CAMPS_ORIGIN + "/camps/" + p.id;
  const nodes: object[] = [breadcrumb([{ name: p.city, path: cityPath }, { name: p.name, path: "/camps/" + p.id }])];
  if (p.season !== LATEST_SEASON || p.sessions.length === 0) return campJsonLd(nodes);

  const address = p.address && !("multiple" in p.address) ? p.address : null;
  const location = address?.street && address.city ? {
    "@type": "Place",
    name: p.venue || address.street,
    address: {
      "@type": "PostalAddress",
      streetAddress: address.street,
      addressLocality: address.city,
      addressRegion: address.state,
      postalCode: address.zip,
      addressCountry: "US",
    },
  } : undefined;
  const organization = { "@type": "Organization", name: p.operator };
  const dates = p.sessions.map((s) => ({ startDate: s.start, endDate: s.end }));
  const isEvent = dates.length === 1 && location;
  const source = isEvent ? eventSources.get(p.operatorSlug) : undefined;
  // An additional registration landing must also be linked on the camp page.
  const offerUrl = source?.registrationPage === p.url ? p.url : registrationHref;
  const summaryPrice = priceRangeFor(p);
  const offers = summaryPrice ? {
    ...(summaryPrice[0] === summaryPrice[1]
      ? { "@type": "Offer", price: summaryPrice[0] / 100 }
      : { "@type": "AggregateOffer", lowPrice: summaryPrice[0] / 100, highPrice: summaryPrice[1] / 100 }),
    priceCurrency: "USD",
    url: offerUrl,
  } : undefined;
  const core = { name: p.name, description, url, image: CAMPS_OG_IMAGE, offers };
  if (isEvent) {
    nodes.push({
      "@type": "Event",
      ...core,
      ...dates[0],
      location,
      eventStatus: "https://schema.org/EventScheduled",
      ...(source && { organizer: { ...organization, url: source.organizerUrl } }),
    });
  } else {
    nodes.push({
      "@type": "Course",
      ...core,
      provider: organization,
      hasCourseInstance: dates.map((date) => ({ "@type": "CourseInstance", ...date, location })),
    });
  }
  return campJsonLd(nodes);
}
