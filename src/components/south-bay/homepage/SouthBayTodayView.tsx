// The Home tab is hand-curated. The build checks its section imports in
// scripts/check-home-locked.mjs.
import { SOUTH_BAY_CITIES } from "../../../lib/south-bay/cities";
import { useDayPlan, useDayPlanClock, type ViewPlan } from "../../../lib/south-bay/dayPlanView";
import defaultPlansJson from "../../../data/south-bay/default-plans.json";
import ForecastCard, { forecastSeedFromPlans } from "../cards/ForecastCard";
import DayPlanCards from "../day-plan/DayPlanCards";
import DayPlanControls from "../day-plan/DayPlanControls";
import NewsletterSignup from "../NewsletterSignup";
import PhotoStrip from "./PhotoStrip";
import WeekendAheadCard from "./WeekendAheadCard";

// A stable weather context for the region. The planner still considers the
// entire South Bay when choosing activities.
const REGIONAL_CONTEXT_CITY = "campbell";
const defaults = defaultPlansJson.plans as Record<string, ViewPlan>;
const forecastSeed = forecastSeedFromPlans(Object.values(defaults));

export default function SouthBayTodayView({ buildDayPt, eventLinks }: {
  buildDayPt: string;
  eventLinks?: Record<string, string>;
}) {
  const clock = useDayPlanClock(buildDayPt);
  const { isTomorrow, cards, plan, error, loading, reshufflePlan, ...controls } = useDayPlan({
    city: REGIONAL_CONTEXT_CITY,
    scope: "regional",
    defaults,
    clock,
  });

  return (
    <div className="sbt-home-shell">
      <ForecastCard homeCity={REGIONAL_CONTEXT_CITY} buildDayPt={buildDayPt} initialForecast={forecastSeed} showCity />

      <div className="sbt-hero">
        <h1 className="sbt-hero-title">What should we do {isTomorrow ? "tomorrow" : "today"}?</h1>
        <DayPlanControls
          {...controls}
          reshufflePlan={reshufflePlan}
          loading={loading}
          cards={cards}
          city={plan?.city || REGIONAL_CONTEXT_CITY}
          weather={plan?.weather ?? null}
        />
      </div>

      {error && <p className="sbt-plan-empty-note" role="alert">The plan didn’t load. {error}</p>}
      {!loading && !cards.length && (
        <div className="sbt-plan-empty">
          <p className="sbt-plan-empty-title">
            {plan?.cards.length
              ? "That’s a wrap on today’s plan. Reshuffle or try a classic."
              : "There’s no day plan ready. Reshuffle or try a classic."}
          </p>
          {plan?.weather && <p className="sbt-plan-empty-weather">{plan.weather}</p>}
          <ul className="sbt-plan-empty-list">
            <li>
              <strong>Walk downtown Los Gatos.</strong> Start at a local coffee counter, browse N Santa Cruz Ave, then follow the busiest lunch patio.
            </li>
            <li>
              <strong>Computer History Museum + Shoreline.</strong> Hit the permanent exhibits, then walk the lake trail for an hour.
            </li>
            <li>
              <strong>Santana Row stroll + dinner.</strong> Window-shop the open-air blocks, pick any of the patios for dinner.
            </li>
          </ul>
          <div className="sbt-plan-empty-actions">
            <a href="/events" className="sb-btn sb-btn--primary">Browse events →</a>
          </div>
        </div>
      )}

      <DayPlanCards cards={cards} loading={loading} isTomorrow={isTomorrow} eventLinks={eventLinks} headingLevel={2} />

      <div className="sbt-strip-frame">
        <PhotoStrip />
      </div>

      <div className="sbt-home-news">
        <div className="sbt-news-card">
          <NewsletterSignup variant="inline" />
          <a className="sbt-news-preview" href="/newsletters/latest">Read today’s issue →</a>
        </div>
      </div>

      <WeekendAheadCard todayIso={clock.todayIso} eventLinks={eventLinks} />

      <nav aria-label="Browse by city" className="sbt-home-section sbt-home-cities">
        <div className="sb-section-header sbt-home-head">
          <h2 className="sb-section-title">Or browse by city</h2>
        </div>
        <div className="sbt-city-pills">
          {SOUTH_BAY_CITIES.map((city) => (
            <a key={city.id} href={`/city/${city.id}`} className="sbt-city-pill">{city.name}</a>
          ))}
        </div>
      </nav>
    </div>
  );
}
