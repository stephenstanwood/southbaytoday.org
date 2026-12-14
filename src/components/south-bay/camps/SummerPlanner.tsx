import { useEffect, useRef, useState } from "react";
import { formatCents, formatRange, runsDuringWeek } from "../../../lib/south-bay/campFormat";
import type { CampIndex, CampRow } from "../../../lib/south-bay/campDirectory";

type Booking = { id: string; start: string; end: string; child: number };
interface Plan {
  saved: string[];
  bookings: Booking[];
  children: number;
}
const blank = (): Plan => ({ saved: [], bookings: [], children: 1 });
const localKey = (year: number) => `sbt:camps:planner:${year}:1`;
const isId = (s: unknown): s is string => typeof s === "string" && /^[a-z0-9-]+$/.test(s);
const isDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);

function parsePlan(raw: string | null) {
  if (!raw) return blank();
  try {
    const p = JSON.parse(raw);
    const saved: string[] = Array.isArray(p.saved) ? [...new Set<string>(p.saved.filter(isId))] : [];
    const children =
      Number.isSafeInteger(p.children) && p.children >= 1 && p.children <= 20 ? p.children : 1;
    const bookings: Booking[] = Array.isArray(p.bookings)
      ? p.bookings.filter(
          (b: Booking) =>
            b &&
            saved.includes(b.id) &&
            isDay(b.start) &&
            isDay(b.end) &&
            b.start <= b.end &&
            Number.isInteger(b.child) &&
            b.child >= 1 &&
            b.child <= children,
        )
      : [];
    return { saved, children, bookings };
  } catch {
    return blank();
  }
}

export function useSummerPlan(season?: number) {
  const [plan, setPlan] = useState<Plan>(blank);
  const [ready, setReady] = useState(false);
  const [shared, setShared] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  useEffect(() => {
    if (!season) return;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(localKey(season));
    } catch {
      setStorageFailed(true);
    }
    const encoded = new URLSearchParams(window.location.hash.slice(1)).get("plan");
    let imported: Plan | null = null;
    if (encoded)
      try {
        imported = parsePlan(atob(encoded));
      } catch {
        /* Invalid share. */
      }
    setPlan(imported ?? parsePlan(saved));
    setShared(!!imported);
    setReady(true);
  }, [season]);
  useEffect(() => {
    if (!ready || shared || !season) return;
    try {
      localStorage.setItem(localKey(season), JSON.stringify(plan));
    } catch {
      setStorageFailed(true);
    }
  }, [plan, ready, shared, season]);
  const toggle = (id: string) =>
    setPlan((p) =>
      p.saved.includes(id)
        ? {
            ...p,
            saved: p.saved.filter((s) => s !== id),
            bookings: p.bookings.filter((b) => b.id !== id),
          }
        : { ...p, saved: [...p.saved, id] },
    );
  function keepSharedPicks() {
    if (!season) return;
    try {
      const local = parsePlan(localStorage.getItem(localKey(season)));
      const key = (b: Booking) => [b.child, b.id, b.start, b.end].join("/");
      const merged = {
        children: Math.max(local.children, plan.children),
        saved: [...new Set([...local.saved, ...plan.saved])],
        bookings: [...new Map([...local.bookings, ...plan.bookings].map((b) => [key(b), b])).values()],
      };
      localStorage.setItem(localKey(season), JSON.stringify(merged));
      setPlan(merged);
      setShared(false);
      history.replaceState(history.state, "", location.pathname + location.search);
    } catch {
      setStorageFailed(true);
    }
  }
  return { plan, setPlan, toggle, ready, shared, storageFailed, keepSharedPicks };
}

function bookingCost(row: CampRow | undefined, b: Booking) {
  if (!row?.price || !row.sessions?.some(([s, e]) => s === b.start && e === b.end)) return null;
  const [min, max, per] = row.price;
  const days = Math.round((Date.parse(b.end) - Date.parse(b.start)) / 86400000) + 1;
  if (per === "day" && days !== 1) return null;
  const units = per === "week" ? Math.ceil(days / 7) : 1;
  return [min * units, max * units];
}

export function SummerPlanner({
  index,
  model,
  open,
  onClose,
}: {
  index: CampIndex;
  model: ReturnType<typeof useSummerPlan>;
  open: boolean;
  onClose: () => void;
}) {
  const { plan, setPlan, toggle } = model;
  const [child, setChild] = useState(1);
  const [message, setMessage] = useState("");
  const [shareUrl, setShareUrl] = useState("");
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (open && panel.current) panel.current.focus({ preventScroll: true });
  }, [open]);
  if (!open) return null;
  const byId = new Map(index.programs.map((r) => [r.id, r]));
  const bookings = plan.bookings;
  const costs = bookings.map((b) => bookingCost(byId.get(b.id), b));
  const min = costs.reduce((a, c) => a + (c?.[0] ?? 0), 0);
  const max = costs.reduce((a, c) => a + (c?.[1] ?? 0), 0);
  const missing = costs.filter((c) => c === null).length;
  const assign = (id: string, value: string) => {
    if (!value) return;
    const [start, end] = value.split("/");
    setPlan((p) =>
      p.bookings.some((b) => b.id === id && b.start === start && b.end === end && b.child === child)
        ? p
        : { ...p, bookings: [...p.bookings, { id, start, end, child }] },
    );
  };
  const share = async () => {
    const url = new URL("/camps", location.origin);
    url.hash = new URLSearchParams({ plan: btoa(JSON.stringify(plan)) }).toString();
    try {
      await navigator.clipboard.writeText(url.href);
      setMessage("Plan link copied.");
      setShareUrl("");
    } catch {
      setShareUrl(url.href);
      setMessage("Copy the link below.");
    }
  };
  return (
    <section
      className="camps-planner camps-section"
      ref={panel}
      tabIndex={-1}
      aria-labelledby="my-summer-title"
    >
      <div className="camps-finder-head">
        <h2 id="my-summer-title" className="camps-h2">
          My Summer
        </h2>
        <button className="camps-clear" onClick={onClose}>
          Close planner
        </button>
      </div>
      <p>
        {model.shared
          ? "You’re viewing a shared plan. Add these picks to this device or copy a link to share your changes."
          : model.storageFailed
            ? "This browser can’t save your plan. Copy a plan link to keep these picks."
            : "Save camps, then choose sessions for each child. Your plan stays on this device."}
      </p>
      <div className="camps-plan-controls">
        <label className="camps-field">
          <span>Plan for </span>
          <select value={child} onChange={(e) => setChild(+e.target.value)}>
            {Array.from({ length: plan.children }, (_, i) => (
              <option value={i + 1} key={i}>
                Child {i + 1}
              </option>
            ))}
          </select>
        </label>
        {plan.children < 20 && (
          <button
            className="camps-toggle"
            onClick={() => {
              setPlan((p) => ({ ...p, children: p.children + 1 }));
              setChild(plan.children + 1);
            }}
          >
            Add child
          </button>
        )}
        {model.shared && (
          <button className="camps-toggle" onClick={model.keepSharedPicks}>
            Add shared picks to this device
          </button>
        )}
        <button className="camps-toggle" onClick={share}>
          Copy plan link
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      {shareUrl && (
        <input
          aria-label="Shareable plan link"
          readOnly
          value={shareUrl}
          onFocus={(e) => e.target.select()}
        />
      )}
      {plan.saved.length ? (
        <ul className="camps-shortlist">
          {plan.saved.map((id) => {
            const row = byId.get(id);
            const sessions =
              row?.season === index.latestSeason && row.term === "summer" ? row.sessions : [];
            return (
              <li key={id}>
                <div>
                  {row ? (
                    <a href={`/camps/${id}`}>{row.name}</a>
                  ) : (
                    <span>A camp you saved is no longer listed</span>
                  )}
                  {row && (
                    <small>
                      {index.operators[row.op]?.name} ·{" "}
                      {row.variant || row.venue || row.city.replace(/-/g, " ")}
                    </small>
                  )}
                </div>
                {sessions?.length ? (
                  <label className="camps-field">
                    <span className="camps-sr">Choose a session for {row?.name}</span>
                    <select value="" onChange={(e) => assign(id, e.target.value)}>
                      <option value="">Add a session for Child {child}</option>
                      {sessions.map(([s, e]) => (
                        <option key={s + e} value={s + "/" + e}>
                          {formatRange(s, e)}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <small>No {index.latestSeason} summer sessions posted yet</small>
                )}
                <button className="camps-clear" onClick={() => toggle(id)}>
                  Remove
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p>Choose “Save camp” on a listing to start a shortlist.</p>
      )}
      <ul className="camps-plan-weeks">
        {index.weeks.map((w) => {
          const monday = Date.parse(w.start);
          const weekDays = Array.from({ length: 7 }, (_, d) =>
            new Date(monday + d * 86400000).toISOString().slice(0, 10),
          );
          const picks = bookings.filter(
            (b) => b.child === child && runsDuringWeek([[b.start, b.end]], w.start, weekDays[6]),
          );
          const openDays = weekDays
            .slice(0, 5)
            .filter((day) => !picks.some((b) => b.start <= day && b.end >= day));
          const gaps = openDays.map((day) =>
            new Date(day).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
          );
          return (
            <li key={w.start} data-filled={!!picks.length}>
              <strong>{w.label}</strong>
              {!picks.length ? (
                <span>Open week</span>
              ) : (
                gaps.length > 0 && <span>Open: {gaps.join(", ")}</span>
              )}
              {picks.map((b) => (
                <div key={b.id + b.start + b.end}>
                  <a href={`/camps/${b.id}`}>{byId.get(b.id)?.name ?? b.id}</a> ·{" "}
                  {formatRange(b.start, b.end)}
                  <button
                    className="camps-clear"
                    aria-label={`Remove ${byId.get(b.id)?.name} session`}
                    onClick={() =>
                      setPlan((p) => ({ ...p, bookings: p.bookings.filter((x) => x !== b) }))
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
            </li>
          );
        })}
      </ul>
      <p>
        <strong>Estimated family tuition</strong>{" "}
        {missing === costs.length && missing
          ? "Price unavailable"
          : min === max
            ? formatCents(min)
            : `${formatCents(min)}–${formatCents(max)}`}
        {missing > 0 &&
          missing < costs.length &&
          ` · ${missing} session${missing === 1 ? "" : "s"} without a price`}
        . Fees and optional care are extra.
      </p>
    </section>
  );
}
