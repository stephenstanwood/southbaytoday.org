import { useState } from "react";
import weekendPicks from "../../../data/south-bay/weekend-picks.json";
import { getCityName } from "../../../lib/south-bay/cities";
import { eventThumbnailUrl } from "../../../lib/south-bay/eventThumbnail.mjs";
import { addDaysIso, formatIsoDay, parseMinutes, weekdayOfIso, weekendIsosFrom } from "../../../lib/south-bay/timeHelpers";
import type { City } from "../../../lib/south-bay/types";
import { calendarDaysAgo, todayPT } from "../../../lib/south-bay/useTodayPT";

type WeekendPick = {
  id: string;
  title: string;
  date: string;
  time: string | null;
  city: string;
  locality?: string | null;
  url: string;
  why: string;
  photoRef?: string | null;
  image?: string | null;
};

function flyerFit(img: HTMLImageElement): boolean {
  if (!img.naturalWidth || !img.naturalHeight) return false;
  const ratio = img.naturalWidth / img.naturalHeight;
  return ratio < 0.85 || ratio > 1.75;
}

export default function WeekendAheadCard({ todayIso, eventLinks }: {
  todayIso: string;
  eventLinks?: Record<string, string>;
}) {
  const dow = weekdayOfIso(todayIso);
  if (dow === 6 || dow === 0) return null;
  if (calendarDaysAgo(todayPT(new Date(weekendPicks.generatedAt)), todayIso) > 8) return null;

  const [saturday, sunday] = weekendIsosFrom(todayIso);
  const picks: WeekendPick[] = weekendPicks.picks;
  const sortByTime = (a: WeekendPick, b: WeekendPick) =>
    (parseMinutes(a.time ?? "") ?? 1440) - (parseMinutes(b.time ?? "") ?? 1440);
  const sats = picks.filter((pick) => pick.date === saturday).sort(sortByTime).slice(0, 2);
  const suns = picks.filter((pick) => pick.date === sunday).sort(sortByTime).slice(0, 2);
  if (sats.length !== 2 || suns.length !== 2) return null;

  const tomorrow = addDaysIso(todayIso, 1);
  return (
    <section aria-labelledby="weekend-ahead-heading" className="sbt-home-section">
      <header className="sb-section-header sbt-home-head">
        <div>
          <h2 id="weekend-ahead-heading" className="sb-section-title">The Weekend Ahead</h2>
          <p className="sbt-home-dek">Four picks for Saturday and Sunday.</p>
        </div>
        <a className="sb-btn" href="/events?weekend=1">All weekend events →</a>
      </header>
      <div className="sbt-tiles">
        {[...sats, ...suns].map((pick) => (
          <WeekendTile
            key={pick.id}
            pick={pick}
            day={pick.date === tomorrow ? "Tomorrow" : formatIsoDay(pick.date, { weekday: "short" })}
            eventLink={eventLinks?.[`event:${pick.id}`]}
          />
        ))}
      </div>
    </section>
  );
}

function WeekendTile({ pick, day, eventLink }: { pick: WeekendPick; day: string; eventLink?: string }) {
  const venuePhoto = pick.photoRef
    ? `/api/place-photo?ref=${encodeURIComponent(pick.photoRef)}&w=400&h=300` : null;
  const [venueFailed, setVenueFailed] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [thumbnailFailed, setThumbnailFailed] = useState(false);
  const [isFlyer, setIsFlyer] = useState(false);
  const useVenue = Boolean(venuePhoto && !venueFailed);
  const thumbnail = thumbnailFailed ? null : eventThumbnailUrl(pick.image, { preserveAspect: true });
  const photo = useVenue ? venuePhoto : imageFailed ? null : thumbnail ?? pick.image;

  return (
    <a
      className="sbt-tile"
      href={eventLink || pick.url}
      target={eventLink ? undefined : "_blank"}
      rel={eventLink ? undefined : "noopener noreferrer"}
    >
      <div className={`sbt-tile-media sbt-ph${isFlyer ? " is-flyer" : ""}`}>
        {photo && (
          <img
            key={photo}
            className="sbt-tile-img"
            src={photo}
            alt=""
            loading="lazy"
            decoding="async"
            width={400}
            height={300}
            ref={(img) => { if (!useVenue && img?.complete) setIsFlyer(flyerFit(img)); }}
            onLoad={(event) => { if (!useVenue) setIsFlyer(flyerFit(event.currentTarget)); }}
            onError={() => {
              if (useVenue) setVenueFailed(true);
              else if (thumbnail) setThumbnailFailed(true);
              else setImageFailed(true);
            }}
          />
        )}
      </div>
      <div className="sbt-tile-bottom">
        <p className="sbt-tile-meta">{day} · {pick.locality || getCityName(pick.city as City)}{pick.time ? ` · ${pick.time}` : ""}</p>
        <h3 className="sbt-tile-title">{pick.title}</h3>
        {pick.why && <p className="sbt-tile-why">{pick.why}</p>}
      </div>
    </a>
  );
}
