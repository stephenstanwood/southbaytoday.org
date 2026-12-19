import { useRef, useState, type KeyboardEvent } from "react";
import type { City } from "../../../lib/south-bay/types";
import { getCityName } from "../../../lib/south-bay/cities";
import { COUNCIL_AGENDA_URLS, COUNCIL_CITIES, formatCouncilTime, type CouncilSourceHealth, type DigestData, type UpcomingCouncilMeeting } from "../../../lib/south-bay/councilData";
import { councilCalendarNotice, isCouncilRetreat, nextCouncilMeeting } from "../../../lib/south-bay/nextCouncilMeeting.mjs";
import { calendarDaysAgo } from "../../../lib/south-bay/useTodayPT";

interface Props {
  city: City;
  onCityChange: (city: City) => void;
  digests: Partial<Record<City, DigestData>>;
  upcomingMeetings: Partial<Record<City, UpcomingCouncilMeeting>>;
  sourceHealth: Partial<Record<City, CouncilSourceHealth>>;
  todayIso: string;
}

export default function CouncilDigestTurnstile({ city, onCityChange, digests, upcomingMeetings, sourceHealth, todayIso }: Props) {
  const [focusedCity, setFocusedCity] = useState<City | null>(null);
  const tabs = useRef<Partial<Record<City, HTMLButtonElement | null>>>({});

  function onTabKeyDown(event: KeyboardEvent, index: number) {
    const last = COUNCIL_CITIES.length - 1;
    let next: number;
    switch (event.key) {
      case "ArrowLeft": next = index === 0 ? last : index - 1; break;
      case "ArrowRight": next = index === last ? 0 : index + 1; break;
      case "Home": next = 0; break;
      case "End": next = last; break;
      default: return;
    }
    event.preventDefault();
    tabs.current[COUNCIL_CITIES[next]]?.focus();
  }

  return (
    <div className="cdt-wrap">
      <div
        className="cdt-chips"
        role="tablist"
        aria-label="Council digests by city"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocusedCity(null);
        }}
      >
        {COUNCIL_CITIES.map((candidate, index) => (
          <button
            key={candidate}
            ref={(node) => { tabs.current[candidate] = node; }}
            type="button"
            role="tab"
            id={`digest-tab-${candidate}`}
            aria-controls={`digest-panel-${candidate}`}
            aria-selected={candidate === city}
            tabIndex={candidate === (focusedCity ?? city) ? 0 : -1}
            onFocus={() => setFocusedCity(candidate)}
            onClick={() => onCityChange(candidate)}
            onKeyDown={(event) => onTabKeyDown(event, index)}
            className="gov-pill cdt-chip"
          >
            {getCityName(candidate)}
          </button>
        ))}
      </div>

      {COUNCIL_CITIES.map((candidate) => {
        const active = city === candidate;
        const digest = digests[candidate];
        const upcoming = nextCouncilMeeting(upcomingMeetings[candidate], todayIso);
        return (
          <div
            key={candidate}
            id={`digest-panel-${candidate}`}
            role="tabpanel"
            aria-labelledby={`digest-tab-${candidate}`}
            hidden={!active}
            tabIndex={active ? 0 : undefined}
          >
            {active && (
              <DigestBody
                city={candidate}
                digest={digest}
                nextMeeting={upcoming ?? undefined}
                calendarNotice={councilCalendarNotice(sourceHealth[candidate], upcoming)}
                stale={Boolean(digest?.meetingDateIso && calendarDaysAgo(digest.meetingDateIso, todayIso) > 21)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function NextMeetingBox({ city, meeting, notice }: { city: City; meeting?: UpcomingCouncilMeeting; notice: string | null }) {
  if (!meeting && !notice) return null;
  const items = (meeting?.agendaItems ?? []).slice(0, 4);
  const time = formatCouncilTime(meeting?.startTime);
  const url = meeting?.url ?? COUNCIL_AGENDA_URLS[city];
  return (
    <div className="cdt-next">
      <div className="cdt-next-label">
        {meeting && notice ? "Scheduled meeting" : "Next meeting"}
        {meeting && <> · <time dateTime={meeting.date}>{meeting.displayDate}</time></>}
        {time && <> · <span className="whitespace-nowrap">{time} PT</span></>}
      </div>
      {meeting && isCouncilRetreat(meeting.bodyName) && <div><strong>{meeting.bodyName}</strong></div>}
      {notice && <p className="cdt-next-notice">{notice}</p>}
      {items.length > 0 && (
        <ul className="cdt-next-items">
          {items.map((item) => <li key={item.sequence}>{item.title}</li>)}
        </ul>
      )}
      {url && (
        <a href={url} target="_blank" rel="noopener noreferrer" className="cdt-next-link">
          {!meeting ? "Check the official calendar ↗" : items.length > 0 ? "Full agenda ↗" : "Meeting details ↗"}
        </a>
      )}
    </div>
  );
}

function DigestBody({ city, digest, nextMeeting, calendarNotice, stale }: {
  city: City;
  digest: DigestData | undefined;
  nextMeeting: UpcomingCouncilMeeting | undefined;
  calendarNotice: string | null;
  stale: boolean;
}) {
  const source = digest?.sourceUrl || COUNCIL_AGENDA_URLS[city];
  return (
    <article className="cdt-card">
      <header className="cdt-header">
        <div className="cdt-eyebrow">{digest?.body ?? (city === "los-gatos" ? "Town Council" : "City Council")}</div>
        <h3 className="cdt-title">{getCityName(city)}</h3>
        <div className="cdt-date">
          {digest ? <time dateTime={digest.meetingDateIso}>{digest.meetingDate}</time> : "No digest on file yet"}
          {stale && <span className="cdt-stale-tag">Latest on file</span>}
        </div>
      </header>

      {digest?.summary && <p className="cdt-summary">{digest.summary}</p>}
      {digest?.keyTopics?.length ? (
        <>
          <h4 className="cdt-subhead">What came up</h4>
          <ul className="cdt-topics">
            {digest.keyTopics.map((topic, index) => <li key={index}>{topic}</li>)}
          </ul>
        </>
      ) : null}

      <NextMeetingBox city={city} meeting={nextMeeting} notice={calendarNotice} />

      <footer className="cdt-footer">
        {source && (
          <a href={source} target="_blank" rel="noopener noreferrer" className="sb-btn">
            {digest?.sourceUrl ? "View this agenda ↗" : "View agendas ↗"}
          </a>
        )}
        <a href={`/gov/${city}`} className="sb-btn sb-btn--quiet">Digest permalink</a>
      </footer>
    </article>
  );
}
