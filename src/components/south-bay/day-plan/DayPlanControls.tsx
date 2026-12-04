import { useState } from "react";
import type { DayPlanCard } from "../../../lib/south-bay/dayPlanView";

export default function DayPlanControls({
  kids, changeAudience, reshufflePlan, loading, cards, city, weather, planDate,
}: {
  kids: boolean;
  changeAudience: (kids: boolean) => void;
  reshufflePlan: () => void;
  loading: boolean;
  cards: DayPlanCard[];
  city: string;
  weather: string | null;
  planDate: string;
}) {
  return (
    <div className="sbt-hero-actions">
      <div role="group" aria-label="Audience" className="sbt-seg" data-kids={kids}>
        <button type="button" className="sbt-seg-btn" aria-pressed={!kids} onClick={() => changeAudience(false)}>No kids</button>
        <button type="button" className="sbt-seg-btn" aria-pressed={kids} onClick={() => changeAudience(true)}>Kids</button>
      </div>
      <div className="sbt-hero-btns">
        <button
          type="button"
          onClick={reshufflePlan}
          disabled={loading}
          aria-busy={loading || undefined}
          className={`sb-btn sb-btn--primary sbt-hero-shuffle${loading ? " is-loading" : ""}`}
        >
          Reshuffle <span className="sbt-hero-shuffle-icon" aria-hidden="true">↻</span>
        </button>
        {cards.length > 1 && (
          loading
            ? <span className="sb-btn sbt-hero-share" aria-hidden="true" style={{ visibility: "hidden" }}>Share ↗</span>
            : <ShareButton key={[planDate, kids, ...cards.map((card) => card.id)].join("|")} cards={cards} city={city} kids={kids} weather={weather} planDate={planDate} />
        )}
      </div>
    </div>
  );
}

function ShareButton({ cards, city, kids, weather, planDate }: {
  cards: DayPlanCard[];
  city: string;
  kids: boolean;
  weather: string | null;
  planDate: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [status, setStatus] = useState<"idle" | "copied" | "link" | "failed">("idle");

  async function handleShare() {
    if (sharing) return;
    setSharing(true);
    let link = url;
    try {
      if (!link) {
        const response = await fetch("/api/share-plan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cards, city, kids, weather, planDate }),
        });
        const data = await response.json();
        if (!response.ok || typeof data.url !== "string") throw new Error("Share link failed");
        link = data.url as string;
        setUrl(link);
      }
      if (navigator.share) {
        try {
          await navigator.share({ title: "My day plan — South Bay Today", url: link });
          setStatus("idle");
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") return;
        }
      }
      await navigator.clipboard.writeText(link);
      setStatus("copied");
    } catch {
      setStatus(link ? "link" : "failed");
    } finally {
      setSharing(false);
    }
  }

  if (status === "link" && url) {
    return <a className="sb-btn sbt-hero-share" href={url}>Open plan ↗</a>;
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      disabled={sharing}
      aria-busy={sharing || undefined}
      className={`sb-btn sbt-hero-share${status === "copied" ? " is-copied" : ""}`}
    >
      {sharing ? "Creating link…" : status === "failed" ? "Retry share" : status === "copied" ? "Copied ✓" : "Share ↗"}
    </button>
  );
}
