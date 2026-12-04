import { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import type { CSSProperties } from "react";
import { BUCKET_LABELS, type Bucket } from "../../../lib/south-bay/buckets";
import { getCityName } from "../../../lib/south-bay/cities";
import {
  PLAN_DISPLAY_BUCKETS, bucketForPlanCard, type DayPlanCard,
} from "../../../lib/south-bay/dayPlanView";
import { eventPhotoSources, stockPhotoByUrl } from "../../../lib/south-bay/eventStockPhotos.mjs";
import { cleanDisplayCopy, cleanDisplayName } from "../../../lib/south-bay/displayText.mjs";
import type { City } from "../../../lib/south-bay/types";

const PAIR_COLORS = ["var(--sb-sunset)", "var(--sb-coral)", "var(--sb-accent)"];
const CATEGORY_EMOJI: Record<string, string> = {
  food: "🍽️", outdoor: "🌿", museum: "🏛️", entertainment: "🎭",
  wellness: "💆", shopping: "🛍️", arts: "🎨", events: "📅",
  sports: "⚾", neighborhood: "🏘️",
};

export default function DayPlanCards({
  cards, loading, isTomorrow, eventLinks, headingLevel = 3,
}: {
  cards: DayPlanCard[];
  loading: boolean;
  isTomorrow: boolean;
  eventLinks?: Record<string, string>;
  headingLevel?: 2 | 3;
}) {
  if (!cards.length) {
    if (!loading) return null;
    return (
      <div className="sbt-plan-loading">
        <LoadingVerb />
        <div className="sbt-plan-grid" aria-hidden="true">
          {PLAN_DISPLAY_BUCKETS.map((bucket) => <PlanSkeleton key={bucket} />)}
        </div>
      </div>
    );
  }

  const byBucket = new Map<Bucket, DayPlanCard>();
  const orphanCards: DayPlanCard[] = [];
  for (const card of cards) {
    const bucket = bucketForPlanCard(card);
    if (bucket && !byBucket.has(bucket)) byBucket.set(bucket, card);
    else orphanCards.push(card);
  }
  const firstPhoto = PLAN_DISPLAY_BUCKETS.map((bucket) => byBucket.get(bucket))
    .find((card) => card && (card.photoRef || card.image || card.source === "event"));

  return (
    <div className={`sbt-plan-grid${loading ? " is-loading" : ""}`} aria-busy={loading || undefined}>
      {PLAN_DISPLAY_BUCKETS.map((bucket, i) => {
        const card = byBucket.get(bucket);
        if (!card) return null;
        return (
          <BucketSlot
            key={`${bucket}:${card.id}`}
            bucket={bucket}
            card={card}
            accent={PAIR_COLORS[Math.floor(i / 2)]}
            animationDelay={i * 0.05}
            isTomorrow={isTomorrow}
            eventLink={eventLinks?.[card.id]}
            headingLevel={headingLevel}
            priority={firstPhoto?.id === card.id}
          />
        );
      })}
      {orphanCards.length > 0 && (
        <div className="sbt-plan-orphans">
          {orphanCards.map((card, i) => (
            <article
              key={card.id}
              className="sbt-plan-card"
              style={{ "--sbt-pair": PAIR_COLORS[i % PAIR_COLORS.length] } as CSSProperties}
            >
              <span className="sbt-plan-orphan-bar" aria-hidden="true" />
              <CardInner
                card={card}
                emoji={CATEGORY_EMOJI[card.category] || "📍"}
                eventLink={eventLinks?.[card.id]}
                headingLevel={headingLevel}
                showTimeLabel
                showEventTag
              />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

interface UnsplashPhoto {
  url: string;
  photographer: string;
  photographerUrl: string;
  unsplashUrl: string;
}

function CardInner({
  card,
  emoji,
  eventLink,
  priority = false,
  headingLevel = 3,
  showTimeLabel = false,
  showEventTag = false,
}: {
  card: DayPlanCard;
  emoji: string;
  eventLink?: string | null;
  priority?: boolean;
  headingLevel?: 2 | 3;
  showTimeLabel?: boolean;
  /** Bucket cards carry the EVENT tag in their header; header-less legacy
   *  cards show it in the meta row instead. */
  showEventTag?: boolean;
}) {
  const [unsplash, setUnsplash] = useState<UnsplashPhoto | null>(null);
  const [shownPhoto, setShownPhoto] = useState<string | null>(null);
  const isEvent = card.source === "event";
  const internalLink = isEvent ? card.eventPageUrl || eventLink : null;
  const cardUrl = isEvent ? (internalLink || card.url || card.mapsUrl) : (card.mapsUrl || card.url);
  const cardName = cleanDisplayName(card.name) || "";
  const cardBlurb = cleanDisplayCopy(card.blurb) || "";
  const cardVenue = cleanDisplayName(card.venue) || "";

  useEffect(() => {
    if (isEvent || card.photoRef || card.image) return;
    let cancelled = false;
    fetch(`/api/unsplash-photo?query=${encodeURIComponent(card.category)}`)
      .then((r) => r.json())
      .then((d: UnsplashPhoto) => { if (!cancelled && d.url) setUnsplash(d); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [isEvent, card.id, card.category, card.photoRef, card.image]);

  const venuePhoto = card.photoRef
    ? `/api/place-photo?ref=${encodeURIComponent(card.photoRef)}&w=200&h=200` : null;
  const photoSources = isEvent
    ? eventPhotoSources(card, venuePhoto, { thumbnail: true })
    : [card.image, venuePhoto, !card.image && !venuePhoto ? unsplash?.url : null]
        .filter((s): s is string => !!s);
  const credit = shownPhoto && photoSources.includes(shownPhoto)
    ? stockPhotoByUrl(shownPhoto) ?? (shownPhoto === unsplash?.url ? unsplash : null)
    : null;

  // Time hint shown beside the category label. Events ALWAYS show a time
  // — it's a defining property of the card. Fall back to timeBlock when
  // eventTime is missing on legacy cards. Non-event cards opt in via
  // showTimeLabel; bucket-grid place cards leave it off because the slot
  // header (BREAKFAST / MORNING / etc.) already carries the time signal.
  // Only render a hint that contains a digit — if eventTime/timeBlock
  // ended up holding a bucket label (e.g. "Lunch"), the slot header
  // already says it, so swallow the dupe.
  const rawTimeHint = card.source === "event"
    ? (card.eventTime || card.timeBlock || "")
    : (showTimeLabel ? card.timeBlock : "");
  const timeHint = /\d/.test(rawTimeHint) ? rawTimeHint : "";
  const showCategory = !(isEvent && card.category === "events");
  const eventTagInMeta = showEventTag && isEvent;

  const CardHeading = headingLevel === 2 ? "h2" : "h3";
  const content = (
    <>
      {/* Thumbnail column */}
      <div className="sbt-plan-thumbcol">
        <PlanThumb key={photoSources.join("|")} sources={photoSources} emoji={emoji} onShow={setShownPhoto} priority={priority} />
      </div>
      {/* Content */}
      <div className="sbt-plan-body">
        {(timeHint || showCategory || card.city || eventTagInMeta) && (
          <div className="sbt-plan-meta">
            {timeHint && <span className="sbt-plan-time">{timeHint}</span>}
            {showCategory && <span className="sbt-plan-cat">{card.category}</span>}
            {card.city && <span>{getCityName(card.city as City)}</span>}
            {eventTagInMeta && <span className="sbt-plan-badge sbt-plan-badge--event">Event</span>}
          </div>
        )}
        <CardHeading className="sbt-plan-title">{cardName}</CardHeading>
        {isEvent && cardVenue && (
          <div className="sbt-plan-venue">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
            <span>{cardVenue}</span>
          </div>
        )}
        <p className="sbt-plan-blurb">{cardBlurb}</p>
      </div>
    </>
  );

  return (
    <>
      {cardUrl ? (
        <a href={cardUrl} target={internalLink ? undefined : "_blank"} rel={internalLink ? undefined : "noopener noreferrer"} className="sbt-plan-link">{content}</a>
      ) : (
        <div className="sbt-plan-link">{content}</div>
      )}
      {/* Unsplash attribution, only when the photo came from Unsplash. */}
      {credit && (
        <div className="sbt-plan-credit">
          <a href={credit.photographerUrl} target="_blank" rel="noopener noreferrer">{credit.photographer}</a>
          {" · "}
          <a href={credit.unsplashUrl} target="_blank" rel="noopener noreferrer">Unsplash</a>
        </div>
      )}
    </>
  );
}

/** Keep the initial photo discoverable in HTML. A failed source advances
 *  to the next known photo or the category tile. */
function PlanThumb({ sources, emoji, onShow, priority }: {
  sources: string[];
  emoji: string;
  onShow: (src: string | null) => void;
  priority: boolean;
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const src = sources.find((s) => !failed.includes(s));

  const markFailed = useCallback((bad: string) => {
    onShow(null);
    setFailed((f) => (f.includes(bad) ? f : [...f, bad]));
  }, [onShow]);

  // A cached image can be complete (or already broken) the moment it's
  // created; catch that before paint instead of waiting on the event.
  useLayoutEffect(() => {
    const img = imgRef.current;
    if (!img || !src) return;
    if (img.complete) {
      if (img.naturalWidth > 0) {
        onShow(src);
      } else markFailed(src);
    }
  }, [src, markFailed, onShow]);

  if (!src) {
    return <span className="sbt-plan-thumb sbt-ph sbt-plan-thumb--fallback" aria-hidden="true">{emoji}</span>;
  }
  return (
    <span className={"sbt-plan-thumb sbt-ph"}>
      <img
        ref={imgRef}
        src={src}
        alt=""
        width={84}
        height={84}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding={priority ? undefined : "async"}
        className="sbt-img"
        onLoad={() => onShow(src)}
        onError={() => markFailed(src)}
      />
    </span>
  );
}

/** The same activity and meal cards on Home and city pages. */
interface BucketSlotProps {
  bucket: Bucket;
  card: DayPlanCard;
  accent: string;
  animationDelay: number;
  isTomorrow: boolean;
  eventLink?: string | null;
  headingLevel: 2 | 3;
  priority: boolean;
}

function BucketSlot({ bucket, card, accent, animationDelay, isTomorrow, eventLink, headingLevel, priority }: BucketSlotProps) {
  const emoji = CATEGORY_EMOJI[card.category] || "📍";
  const isEvent = card.source === "event";
  return (
    <article
      className={`sbt-plan-card${card.role ? ` sbt-plan-card--${card.role}` : ""}`}
      style={{ "--sbt-pair": accent, animationDelay: `${animationDelay}s` } as CSSProperties}
    >
      <div className="sbt-plan-head">
        <span className="sbt-plan-dot" aria-hidden="true" />
        <span className="sbt-plan-slot">{BUCKET_LABELS[bucket]}</span>
        {(isEvent || card.role) && (
          <span className="sbt-plan-badges">
            {isEvent && <span className="sbt-plan-badge sbt-plan-badge--event">Event</span>}
            {card.role && (
              <span className={`sbt-plan-badge sbt-plan-badge--${card.role}`}>
                {card.role === "pillar" ? (isTomorrow ? "Tomorrow’s pick" : "Today’s pick") : "Nearby"}
              </span>
            )}
          </span>
        )}
      </div>
      <CardInner card={card} emoji={emoji} eventLink={eventLink} headingLevel={headingLevel} priority={priority} />
    </article>
  );
}

/** Loading placeholder in the exact shape of a plan card. */
function PlanSkeleton() {
  return (
    <div className="sbt-plan-card sbt-plan-card--skeleton">
      <div className="sbt-plan-head">
        <span className="sb-skeleton" style={{ width: 104, marginBottom: 0 }} />
      </div>
      <div className="sbt-plan-link">
        <div className="sbt-plan-thumbcol">
          <span className="sbt-plan-thumb sbt-ph is-loading" />
        </div>
        <div className="sbt-plan-body">
          <span className="sb-skeleton" style={{ width: "42%" }} />
          <span className="sb-skeleton" style={{ width: "78%", height: 18 }} />
          <span className="sb-skeleton" style={{ width: "96%" }} />
          <span className="sb-skeleton" style={{ width: "64%" }} />
        </div>
      </div>
    </div>
  );
}

const LOADING_VERBS = [
  "Planning", "Mapping out", "Dreaming up", "Cooking up",
  "Piecing together", "Scouting", "Curating", "Lining up", "Sketching out",
  "Assembling", "Rounding up", "Whipping up", "Mixing up", "Building",
  "Brainstorming", "Crafting", "Shuffling", "Dialing in", "Sorting out",
];

function LoadingVerb() {
  const [verbIdx, setVerbIdx] = useState(0);
  const [charIdx, setCharIdx] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => { setReduceMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);

  useEffect(() => {
    if (reduceMotion) return;
    const verb = LOADING_VERBS[verbIdx % LOADING_VERBS.length];
    const full = `${verb} your day...`;

    if (!deleting && charIdx < full.length) {
      const t = setTimeout(() => setCharIdx((c) => c + 1), 40 + Math.random() * 30);
      return () => clearTimeout(t);
    }
    if (!deleting && charIdx >= full.length) {
      const t = setTimeout(() => setDeleting(true), 1200);
      return () => clearTimeout(t);
    }
    if (deleting && charIdx > 0) {
      const t = setTimeout(() => setCharIdx((c) => c - 1), 20);
      return () => clearTimeout(t);
    }
    if (deleting && charIdx === 0) {
      setDeleting(false);
      setVerbIdx((v) => v + 1);
    }
  }, [charIdx, deleting, reduceMotion, verbIdx]);

  const verb = LOADING_VERBS[verbIdx % LOADING_VERBS.length];
  const full = `${verb} your day...`;
  const display = full.slice(0, charIdx);

  // The typing text is decorative; screen readers get one steady status.
  return (
    <div role="status">
      <span className="sbt-sr">Planning your day…</span>
      <p className="sbt-loading-verb" aria-hidden="true">
        {reduceMotion ? "Planning your day…" : <>{display}<span className="sbt-loading-caret">|</span></>}
      </p>
    </div>
  );
}
