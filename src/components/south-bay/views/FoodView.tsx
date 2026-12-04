import { useEffect, useRef, useState } from "react";
import restaurantRadarJson from "../../../data/south-bay/restaurant-radar.json";
import { farmersMarketsForWeek } from "../../../data/south-bay/events-data";
import {
  type FoodOpening,
  foodCityName,
  foodMapsHref,
  foodOpeningCities,
  foodOpeningGroups,
  foodOpeningsUpdatedAt,
  foodShortDate,
  foodSnapshotDate,
  tileBlurb,
} from "../../../lib/south-bay/foodOpenings";
import { calendarDaysAgo, useTodayPT } from "../../../lib/south-bay/useTodayPT";
import PageHero from "../PageHero";

const DAY_LABEL  = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

// Inline meta separator. The NBSP glues the dot to the word before it, so a
// wrapped line never begins with "·".
const SEP = "\u00a0· ";

// ── Openings, inspections, and coming soon ─────────────────────────────────

type Tone = "open" | "inspection" | "soon";

const STATUS_LABEL: Record<Tone, string> = {
  open: "Opened",
  inspection: "Inspected",
  soon: "Coming soon",
};

// idle: server render / pre-hydration (the <img> paints as it normally would).
// loading: mounted, photo still on its way (placeholder shimmers, img hidden).
// ready: photo painted (fades in). failed: no usable photo (monogram tile).
type PhotoState = "idle" | "loading" | "ready" | "failed";

function monogramFor(name: string): string {
  const letter = name.match(/[A-Za-z0-9]/);
  return letter ? letter[0].toUpperCase() : "";
}

function FoodTile({ item }: { item: FoodOpening }) {
  const isOpen = item.status === "opened";
  const isInspection = item.status === "inspection-complete";
  const tone: Tone = isOpen ? "open" : isInspection ? "inspection" : "soon";
  // Tier 1: real Google Places photo. Tier 2: Recraft food illustration.
  // Tier 3: status-toned placeholder with the name's initial.
  const primary = item.photoRef
    ? `/api/place-photo?ref=${encodeURIComponent(item.photoRef)}&w=480&h=480`
    : item.image
      ? item.image
      : null;
  const fallback = item.photoRef && item.image ? item.image : null;
  const [src, setSrc] = useState<string | null>(primary);
  const [photo, setPhoto] = useState<PhotoState>(primary ? "idle" : "failed");
  const imgRef = useRef<HTMLImageElement>(null);

  const fail = () => {
    if (fallback && src !== fallback) {
      setSrc(fallback);
      setPhoto("loading");
      return;
    }
    setPhoto("failed");
  };

  // A photo can settle (load or 404) before hydration attaches onLoad/onError,
  // so check once on mount rather than waiting for events that already fired.
  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    if (img.complete) {
      if (img.naturalWidth > 0) setPhoto("ready");
      else fail();
    } else {
      setPhoto((state) => (state === "idle" ? "loading" : state));
    }
    // Mount-only: `fail` reads the initial src, which is what the check needs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const city = foodCityName(item.cityId, item.cityName);
  const date = isInspection ? item.inspectionDate : item.date;
  const dateLabel = foodShortDate(date);
  const blurb = tileBlurb(item.name, item.blurb);

  return (
    <a
      href={foodMapsHref(item.name, item.address, city)}
      target="_blank"
      rel="noopener noreferrer"
      className={`food-tile food-tone--${tone}`}
      data-photo={photo}
    >
      <span className="food-tile-media" aria-hidden="true">
        <span className="food-tile-ph">
          <span className="food-tile-mono">{monogramFor(item.name)}</span>
        </span>
        {src && photo !== "failed" && (
          <img
            ref={imgRef}
            className="food-tile-img"
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            onLoad={() => setPhoto("ready")}
            onError={fail}
          />
        )}
      </span>
      <span className="food-tile-badge">{STATUS_LABEL[tone]}</span>
      <span className="food-tile-body">
        <span className="food-tile-scrim" aria-hidden="true" />
        {city && <span className="food-tile-city">{city}</span>}
        <span className="food-tile-name">{item.name}</span>
        {blurb && <span className="food-tile-blurb">{blurb}</span>}
        {item.address && <span className="food-tile-addr">{item.address}</span>}
        {dateLabel && (
          <time className="food-tile-date" dateTime={date ?? undefined}>
            {isOpen ? `Opened ${dateLabel}` : isInspection ? `Final inspection ${dateLabel}` : `Permit ${dateLabel}`}
          </time>
        )}
      </span>
    </a>
  );
}

function NewAndComingSoon() {
  const [city, setCity] = useState("");
  useEffect(() => {
    const readCity = () => {
      const queryCity = new URLSearchParams(window.location.search).get("city");
      setCity(foodOpeningCities.find(([id]) => id === queryCity)?.[0] ?? "");
    };
    readCity();
    window.addEventListener("popstate", readCity);
    return () => window.removeEventListener("popstate", readCity);
  }, []);

  const selectCity = (next: string) => {
    setCity(next);
    const url = new URL(window.location.href);
    if (next) url.searchParams.set("city", next);
    else url.searchParams.delete("city");
    window.history.replaceState(window.history.state, "", url);
  };

  const groups = foodOpeningGroups.map((group) => ({
    ...group,
    rows: group.rows.filter((item) => !city || city === item.cityId),
  }));
  const total = groups.reduce((count, { rows }) => count + rows.length, 0);
  if (!total) return null;

  const updated = foodSnapshotDate(foodOpeningsUpdatedAt);
  const fullListHref = city ? `/food/new?city=${encodeURIComponent(city)}` : "/food/new";
  const visible = groups.reduce((count, { rows }) => count + Math.min(8, rows.length), 0);
  const cityName = foodOpeningCities.find(([id]) => city === id)?.[1];

  return (
    <section className="food-section" aria-labelledby="food-openings-title">
      <header className="food-section-head">
        <h2 className="food-h2" id="food-openings-title">Food Openings &amp; Permits</h2>
        <div className="food-openings-actions">
          {updated && <p className="food-sub">Updated {updated}</p>}
          <a className="food-sub-link" href={fullListHref}>Full list ({total}) <span aria-hidden="true">→</span></a>
        </div>
      </header>

      {foodOpeningCities.length > 0 && (
        <div className="food-city-filter" role="group" aria-label="Filter openings and permits by city">
          {[["", "All cities"], ...foodOpeningCities].map(([id, name]) => (
            <button
              key={id}
              type="button"
              className="sb-chip food-city-chip"
              aria-pressed={city === id}
              aria-controls="food-opening-results"
              onClick={() => selectCity(id)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      <p className="food-filter-summary" role="status">
        {visible < total ? `Showing ${visible} of ${total} listings` : `${total} ${total === 1 ? "listing" : "listings"}`}
        {cityName && ` in ${cityName}`}
      </p>

      <div id="food-opening-results">
        {groups.filter(({ rows }) => rows.length > 0).map(({ id, tone, heading, rows }) => (
          <div key={id} className={`food-group food-tone--${tone}`}>
            <h3 className="food-group-label">{heading}</h3>
            <div className={`food-tile-grid${rows.length <= 2 ? " food-tile-grid--spotlight" : ""}`}>
              {rows.slice(0, 8).map((item) => <FoodTile key={item.id} item={item} />)}
            </div>
          </div>
        ))}
      </div>

      <p className="food-note">
        Santa Clara County health-permit records{SEP}Listings open in Google Maps
      </p>
    </section>
  );
}

// ── Permit Pulse ─────────────────────────────────────────────────────────────

type RadarSignal = "closing" | "opening" | "activity";

type RadarItem = {
  id: string;
  city: string;
  address: string;
  name: string | null;
  description?: string;
  workType?: string;
  signal: RadarSignal;
  label: string;
  valuation?: number;
  date: string;
  blurb?: string | null;
};

const radar = restaurantRadarJson as { generatedAt: string; windowDays?: number; items: RadarItem[] };
const openingNames = new Set(foodOpeningGroups.flatMap(({ rows }) => rows.map(({ name }) => name.trim().toLowerCase())));

function isRoutinePermit(item: RadarItem): boolean {
  if (item.label === "New Signage") return true;
  if (item.label !== "Renovation") return false;
  // A routine remodel is useful here only if the permit names a new tenant or location.
  const context = `${item.description ?? ""} ${item.blurb ?? ""}`;
  return !/\b(?:new (?:location|tenant|restaurant|café|cafe|bakery)|change of (?:use|occupancy)|first location)\b/i.test(context);
}

function permitAddress(address: string): string {
  return address
    .replace(/\bAv(?=\s*(?:#|,|$))/g, "Ave")
    .replace(/\bBl(?=\s*(?:#|,|$))/g, "Blvd")
    .replace(/\bEx(?=\s*(?:Auto Mall|#|,|$))/g, "Expwy")
    .replace(/\bWy(?=\s*(?:#|,|$))/g, "Way");
}

function formatValuation(v: number | undefined): string | null {
  if (!v || v < 50_000) return null;
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1).replace(/\.0$/, "")}M build`;
  return `$${Math.round(v / 1000)}K build`;
}

function PermitPulseRow({ item }: { item: RadarItem }) {
  const isClose = item.signal === "closing";
  const city = foodCityName(item.city);
  const name = item.name?.replace(/\b(?:llc|llp|lp)\b/gi, (suffix) => suffix.toUpperCase()) ?? "Unnamed permit";
  const address = permitAddress(item.address);
  const dateLabel = foodShortDate(item.date);
  const valLabel = formatValuation(item.valuation);
  const icon = isClose ? "⚠" : item.signal === "opening" ? "✦" : "•";

  return (
    <a
      href={foodMapsHref(name, address, city)}
      target="_blank"
      rel="noopener noreferrer"
      className={`food-pulse-row food-pulse-row--${item.signal}`}
    >
      <span className="food-pulse-icon" aria-hidden="true">{icon}</span>
      <span className="food-pulse-body">
        <span className="food-pulse-head">
          <span className="food-pulse-name">{name}</span>
          <span className="food-pulse-tag">{item.label}</span>
        </span>
        {item.blurb && <span className="food-pulse-blurb">{item.blurb}</span>}
        {/* Each " ·" is bound to the word before it (NBSP), so a wrapped
            line never starts with a separator. */}
        <span className="food-pulse-meta">
          {address}{SEP}{city}
          {valLabel && <>{SEP}<span className="food-pulse-val">{valLabel}</span></>}
          {dateLabel && <>{SEP}<time className="food-pulse-date" dateTime={item.date}>Permit {dateLabel}</time></>}
        </span>
      </span>
      <span className="food-pulse-go" aria-hidden="true">↗</span>
    </a>
  );
}

function PermitPulse({ today }: { today: string }) {
  const windowDays = radar.windowDays ?? 60;
  const items = radar.items.filter((item) => {
    if (!item.name || openingNames.has(item.name.trim().toLowerCase()) || isRoutinePermit(item)) return false;
    const age = calendarDaysAgo(item.date, today);
    return age >= 0 && age <= windowDays;
  });

  if (items.length === 0) return null;

  // Closures first, then openings, then activity. Within each, recent first.
  const order: Record<RadarSignal, number> = { closing: 0, opening: 1, activity: 2 };
  items.sort((a, b) => {
    const oa = order[a.signal] ?? 3;
    const ob = order[b.signal] ?? 3;
    if (oa !== ob) return oa - ob;
    return b.date.localeCompare(a.date);
  });
  const visibleItems = items.slice(0, 8);

  const updated = foodSnapshotDate(radar.generatedAt);

  return (
    <section className="food-section" aria-labelledby="food-signals-title">
      <header className="food-section-head">
        <h2 className="food-h2" id="food-signals-title">San José Opening Signals</h2>
        <p className="food-sub">
          Notable activity from city building permits
          {updated && <>{SEP}Updated {updated}</>}
        </p>
      </header>
      <div className="food-pulse-list">
        {visibleItems.map((item) => <PermitPulseRow key={item.id} item={item} />)}
      </div>
      <p className="food-note">
        Permit locations open in Google Maps
      </p>
    </section>
  );
}

// ── Farmers Markets ─────────────────────────────────────────────────────────

function FarmersMarkets({ today }: { today: string }) {
  const visibleDays = farmersMarketsForWeek(today);
  if (visibleDays.length === 0) return null;

  return (
    <section className="food-section" aria-labelledby="food-markets-title">
      <header className="food-section-head">
        <h2 className="food-h2" id="food-markets-title">Farmers Markets</h2>
        <p className="food-sub">
          Weekly schedule across the South Bay, ordered from today onward
        </p>
      </header>

      <div className="food-market-week">
        {visibleDays.map(({ date, weekday, markets }) => {
          const isToday = date === today;
          const label = isToday ? "Today" : DAY_LABEL[weekday];
          return (
            <div key={date} className={`food-market-day${isToday ? " is-today" : ""}`}>
              <div className="food-market-day-head"><span>{label}</span></div>
              <div className="food-market-items">
                {markets.map((m) => {
                  const inner = (
                    <>
                      <span className="food-market-emoji" aria-hidden="true">{m.emoji ?? "🥕"}</span>
                      <span className="food-market-body">
                        <span className="food-market-name">{m.title}</span>
                        <span className="food-market-meta">
                          {m.venue}{SEP}{foodCityName(m.city)}
                          {m.time && <>{SEP}<span className="food-market-time">{m.time}</span></>}
                        </span>
                      </span>
                    </>
                  );
                  return m.url ? (
                    <a
                      key={m.id}
                      href={m.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="food-market-row"
                    >
                      {inner}
                    </a>
                  ) : (
                    <div key={m.id} className="food-market-row">{inner}</div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ── View ────────────────────────────────────────────────────────────────────

function FoodHero() {
  return (
    <PageHero
      eyebrow="South Bay / Food Desk"
      title="Food"
      description="Verified openings, recent final inspections, promising buildouts, and farmers markets across the South Bay."
      // --sb-coral (#F43F7C) is only ~3.4:1 on the hero background as text,
      // so the kicker uses a deeper shade of the same coral (#B8235E, ~5.8:1)
      // rather than a true red.
      accent="#B8235E"
    />
  );
}

export default function FoodView({ buildDayPt }: { buildDayPt?: string }) {
  const today = useTodayPT(buildDayPt);
  return (
    <div className="food-view">
      <FoodHero />
      <NewAndComingSoon />
      <PermitPulse today={today} />
      <FarmersMarkets today={today} />
    </div>
  );
}
