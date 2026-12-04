import { useState, useEffect } from "react";
import type { CSSProperties } from "react";
import type { City } from "../../../lib/south-bay/types";
import { getCityName } from "../../../lib/south-bay/cities";
import { formatIsoDay } from "../../../lib/south-bay/timeHelpers";
import { useTodayPT } from "../../../lib/south-bay/useTodayPT";
import { shortForecastInfo } from "../../../lib/south-bay/weatherProvider.mjs";

type ForecastDay = {
  date: string;
  emoji: string;
  desc: string;
  high: number;
  low: number | null;
  rainPct: number;
};

const SKELETON_DAYS = 5;

interface Props {
  homeCity: City;
  buildDayPt: string;
  initialForecast?: ForecastDay[];
  showCity?: boolean;
}

/** Old nightly plans include the forecast's condition, high and rain odds.
 *  SSR can use those known measurements until the full city forecast arrives. */
export function forecastSeedFromPlans(plans: { planDate: string; weather: string | null }[]): ForecastDay[] {
  const byDate = new Map<string, ForecastDay>();
  for (const { planDate, weather } of plans) {
    const match = weather?.match(/^(.+), high (-?\d+)°F(?:, (\d+)% chance of rain)?$/);
    if (!match || byDate.has(planDate)) continue;
    byDate.set(planDate, {
      date: planDate, emoji: shortForecastInfo(match[1])[0], desc: match[1],
      high: Number(match[2]), low: null, rainPct: Number(match[3] ?? 0),
    });
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

// Colors verified >=4.5:1 against the composited warm page bg (#fbf1e6),
// not just white — the earlier palette read fine on white but two bands
// dropped as low as 2.85:1 once composited over the warm gradient. The
// hottest two bands also moved off true red per house style (no red UI;
// amber/rust ok) onto a rust tone that still reads hottest in the ramp.
function tempColor(t: number): string {
  if (t >= 95) return "#8B3A0F";
  if (t >= 85) return "#A8460C";
  if (t >= 75) return "#9C5504";
  if (t >= 65) return "#456F0C";
  if (t >= 55) return "#0270AA";
  return "#4F46E5";
}

// Today's cell gets a faint wash of its own temperature color.
function tempTint(t: number): string {
  if (t >= 95) return "rgba(139,58,15,0.08)";
  if (t >= 85) return "rgba(168,70,12,0.08)";
  if (t >= 75) return "rgba(156,85,4,0.08)";
  if (t >= 65) return "rgba(69,111,12,0.08)";
  if (t >= 55) return "rgba(2,112,170,0.08)";
  return "rgba(79,70,229,0.08)";
}

export default function ForecastCard({ homeCity, buildDayPt, initialForecast, showCity = false }: Props) {
  const todayISO = useTodayPT(buildDayPt);
  const [live, setLive] = useState<{ city: City; date: string; days: ForecastDay[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const cityName = getCityName(homeCity);

  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    fetch(`/api/weather?city=${homeCity}`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (controller.signal.aborted) return;
        if (data?.forecast?.length) setLive({ city: homeCity, date: todayISO, days: data.forecast });
        else setFailed(true);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [homeCity, todayISO]);

  const liveForecast = live?.city === homeCity && live.date === todayISO ? live.days : null;
  const forecast = (liveForecast ?? initialForecast ?? []).filter((day) => day.date >= todayISO);
  if (!forecast.length && failed) return null;
  const placeholders = liveForecast || failed ? 0 : Math.max(0, SKELETON_DAYS - forecast.length);

  return (
    <div className="sbt-fc-wrap">
      {showCity && <p className="sbt-fc-caption">{cityName} forecast</p>}
      <ul
        className="sbt-fc"
        aria-label={`${cityName} forecast`}
        style={{ "--sbt-fc-n": forecast.length + placeholders } as CSSProperties}
      >
        {forecast.map((day) => {
          const isToday = day.date === todayISO;
          const label = isToday ? "Today" : formatIsoDay(day.date, { weekday: "short" });
          const hasRainEmoji = /🌦|🌧|⛈|🌨/.test(day.emoji);
          const showRain = day.rainPct >= 20 || hasRainEmoji;
          const spoken = `${isToday ? "Today" : formatIsoDay(day.date, { weekday: "long" })}: ${day.desc || "forecast"}, high ${day.high}°${day.low === null ? "" : `, low ${day.low}°`}${showRain ? `, ${day.rainPct}% chance of rain` : ""}`;
          return (
            <li
              key={day.date}
              className={`sbt-fc-day${isToday ? " sbt-fc-day--today" : ""}`}
              style={{ "--sbt-fc-color": tempColor(day.high), "--sbt-fc-tint": tempTint(day.high) } as CSSProperties}
            >
              <span className="sbt-sr">{spoken}</span>
              <span className="sbt-fc-label" aria-hidden="true">{label}</span>
              <div className="sbt-fc-main" aria-hidden="true">
                <span className="sbt-fc-icon" title={day.desc || undefined}>{day.emoji}</span>
                <span className="sbt-fc-hi">{day.high}°</span>
              </div>
              <div className="sbt-fc-sub" aria-hidden="true">
                {day.low !== null && <span className="sbt-fc-lo">{day.low}°</span>}
                {showRain && <span className="sbt-fc-rain">💧{day.rainPct}%</span>}
              </div>
            </li>
          );
        })}
        {Array.from({ length: placeholders }, (_, i) => (
          <li key={i} className="sbt-fc-day" aria-hidden="true">
            <span className="sbt-fc-label"><span className="sbt-fc-sk" style={{ width: 30 }} /></span>
            <div className="sbt-fc-main">
              <span className="sbt-fc-icon"><span className="sbt-fc-sk sbt-fc-sk--icon" /></span>
              <span className="sbt-fc-hi"><span className="sbt-fc-sk" style={{ width: 40 }} /></span>
            </div>
            <div className="sbt-fc-sub">
              <span className="sbt-fc-lo"><span className="sbt-fc-sk" style={{ width: 24 }} /></span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
