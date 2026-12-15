import { useEffect, useState } from "react";
import CouncilDigestTurnstile from "../cards/CouncilDigestTurnstile";
import MinutesSearchCard from "../cards/MinutesSearchCard";
import type { City } from "../../../lib/south-bay/types";
import { getCityName } from "../../../lib/south-bay/cities";
import { COUNCIL_CITIES, formatCouncilTime, type CouncilSourceHealth, type DigestData, type UpcomingCouncilMeeting } from "../../../lib/south-bay/councilData";
import { councilCalendarNotice, nextCouncilMeeting } from "../../../lib/south-bay/nextCouncilMeeting.mjs";
import { calendarDaysAgo, useTodayPT } from "../../../lib/south-bay/useTodayPT";
import digestsJson from "../../../data/south-bay/digests.json";
import upcomingMeetingsJson from "../../../data/south-bay/upcoming-meetings.json";
import PageHero from "../PageHero";

interface Props {
  buildDayPt?: string;
}

const staticDigests: Partial<Record<City, DigestData>> = digestsJson;
const upcomingMeetings: Partial<Record<City, UpcomingCouncilMeeting>> = upcomingMeetingsJson.meetings;
const sourceHealth: Partial<Record<City, CouncilSourceHealth>> = upcomingMeetingsJson.sourceHealth;
const defaultCity = COUNCIL_CITIES[0];
const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short" });
const monthDay = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" });

function CouncilWeekAhead({ todayIso }: { todayIso: string }) {
  const rows = COUNCIL_CITIES.flatMap((city) => {
    const meeting = nextCouncilMeeting(upcomingMeetings[city], todayIso);
    if (!meeting) return [];
    const daysUntil = -calendarDaysAgo(meeting.date, todayIso);
    return daysUntil >= 0 && daysUntil <= 7 ? [{ city, meeting, daysUntil }] : [];
  }).sort((a, b) => a.daysUntil - b.daysUntil || getCityName(a.city).localeCompare(getCityName(b.city)));

  if (rows.length === 0) return null;

  return (
    <section className="gov-section gov-week" aria-labelledby="gov-week-title">
      <div className="sb-section-header gov-section-head">
        <h2 id="gov-week-title" className="sb-section-title">This Week in Council</h2>
      </div>
      <p className="gov-section-blurb">Council meetings in the next 7 days across the South Bay. All times Pacific.</p>
      <ul className="gov-week-list" role="list">
        {rows.map(({ city, meeting, daysUntil }) => {
          const date = new Date(meeting.date);
          const pill = daysUntil === 0 ? "Today" : daysUntil === 1 ? "Tomorrow" : weekday.format(date);
          const items = (meeting.agendaItems ?? []).slice(0, 2);
          const time = meeting.closedSession ? "Closed session" : formatCouncilTime(meeting.startTime);
          const notice = councilCalendarNotice(sourceHealth[city], meeting);
          return (
            <li key={city}>
              <a
                href={meeting.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`gov-week-row${items.length === 0 ? " gov-week-row--compact" : ""}`}
                aria-labelledby={`gov-week-${city} gov-week-${city}-details`}
              >
                <div className="gov-week-when" id={`gov-week-${city}-details`}>
                  <span className={`gov-week-day${daysUntil < 2 ? " is-soon" : ""}`}>{pill}</span>
                  <time className="gov-week-date" dateTime={meeting.date}>{monthDay.format(date)}</time>
                  {time && <span className="gov-week-time">{time}</span>}
                </div>
                <div className="gov-week-body">
                  <div className="gov-week-head" id={`gov-week-${city}`}>
                    <span className="gov-week-city">{getCityName(city)}</span>
                    <span className="gov-week-bodyname">{meeting.bodyName}</span>
                    {notice && <span className="gov-week-notice">Check for changes</span>}
                  </div>
                  {items.length > 0 && (
                    <ul className="gov-week-items">
                      {items.map((item) => <li key={item.sequence}>{item.title}</li>)}
                    </ul>
                  )}
                </div>
                <span className="gov-week-go" aria-hidden="true">↗</span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function GovernmentView({ buildDayPt }: Props) {
  const todayIso = useTodayPT(buildDayPt);
  const [city, setCity] = useState<City>(defaultCity);

  useEffect(() => {
    const syncCity = () => {
      const param = new URLSearchParams(window.location.search).get("city");
      setCity(COUNCIL_CITIES.find((candidate) => candidate === param) ?? defaultCity);
    };
    syncCity();
    window.addEventListener("popstate", syncCity);
    return () => window.removeEventListener("popstate", syncCity);
  }, []);

  function selectCity(nextCity: City) {
    setCity(nextCity);
    const url = new URL(window.location.href);
    url.searchParams.set("city", nextCity);
    window.history.replaceState(window.history.state, "", url);
  }

  return (
    <div className="gov-view">
      <PageHero
        eyebrow="South Bay / Civic Desk"
        title="Local Government"
        description="Council meetings, searchable records, and plain-English summaries from city halls across the South Bay."
        accent="var(--sb-accent)"
      />

      <CouncilWeekAhead todayIso={todayIso} />

      <MinutesSearchCard city={city} onCityChange={selectCity} />

      <section className="gov-section gov-digests" aria-labelledby="gov-digests-title">
        <div className="sb-section-header gov-section-head">
          <h2 id="gov-digests-title" className="sb-section-title">Council Digests</h2>
        </div>
        <p className="gov-section-blurb">Recent council meetings in plain English and what is on the next agenda.</p>
        <CouncilDigestTurnstile
          city={city}
          onCityChange={selectCity}
          digests={staticDigests}
          upcomingMeetings={upcomingMeetings}
          sourceHealth={sourceHealth}
          todayIso={todayIso}
        />
      </section>
    </div>
  );
}
