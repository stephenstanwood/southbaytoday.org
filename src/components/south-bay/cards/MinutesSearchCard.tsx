import { useState, useRef } from "react";
import { getCityName } from "../../../lib/south-bay/cities";
import { COUNCIL_CITIES } from "../../../lib/south-bay/councilData";
import type { City } from "../../../lib/south-bay/types";

interface Citation {
  city: string;
  date: string;
  meetingType: string;
  topic: string;
  title: string;
  excerpt: string;
  sourceUrl?: string;
}

interface AskResponse {
  answer: string;
  followups: string[];
  citations: Citation[];
  totalRecords: number;
}

const STARTERS: { label: string; q: string }[] = [
  { label: "What's happening with housing?",       q: "housing zoning affordable" },
  { label: "Any new parks or trails?",             q: "parks trails recreation" },
  { label: "Where's the budget going?",            q: "budget spending appropriation" },
  { label: "What road projects are approved?",     q: "traffic transportation streets" },
  { label: "Any downtown development in the works?", q: "downtown development construction" },
];

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
}

function abbrevType(t: string): string {
  if (/city council/i.test(t)) return "City Council";
  if (/planning/i.test(t)) return "Planning";
  if (/parks/i.test(t)) return "Parks & Rec";
  if (/transportation/i.test(t)) return "Transportation";
  if (/budget/i.test(t)) return "Budget";
  return t;
}

interface ChatTurn {
  id: string;
  question: string;
  city: City;
  answer: string | null;
  followups: string[];
  citations: Citation[];
  totalRecords: number;
  error: string | null;
  showSources: boolean;
}

interface Props {
  city: City;
  onCityChange: (city: City) => void;
}

export default function MinutesSearchCard({ city, onCityChange }: Props) {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<ChatTurn[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const cityName = getCityName(city);
  const canSubmit = query.trim().length >= 2 && !loading;

  const ask = async (display: string, searchQuery: string) => {
    if (loading) return;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const turn: ChatTurn = {
      id,
      question: display,
      city,
      answer: null,
      followups: [],
      citations: [],
      totalRecords: 0,
      error: null,
      showSources: false,
    };
    setHistory((h) => [...h, turn]);
    setLoading(true);
    setQuery("");

    try {
      const res = await fetch("/api/south-bay/ask-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ city, query: searchQuery }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? `HTTP ${res.status}`);
      }
      const data: AskResponse = await res.json();
      setHistory((h) => {
        return h.map((t) => t.id === id ? {
          ...t,
          answer: data.answer,
          followups: data.followups ?? [],
          citations: data.citations ?? [],
          totalRecords: data.totalRecords ?? 0,
          showSources: (data.citations ?? []).length > 0,
        } : t);
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Something went wrong";
      setHistory((h) => {
        return h.map((t) => t.id === id ? { ...t, error: msg } : t);
      });
    } finally {
      setLoading(false);
      requestAnimationFrame(() => {
        if (bottomRef.current?.dataset.city === city) bottomRef.current.scrollIntoView({ block: "nearest" });
      });
    }
  };

  const handleSubmit: React.ComponentProps<"form">["onSubmit"] = (event) => {
    event.preventDefault();
    if (!canSubmit) return;
    const q = query.trim();
    ask(q, q);
  };

  const toggleSources = (id: string) => {
    setHistory((h) => h.map((turn) => turn.id === id ? { ...turn, showSources: !turn.showSources } : turn));
  };

  const visibleHistory = history.filter((turn) => turn.city === city);
  const hasHistory = visibleHistory.length > 0;

  return (
    <section id="ask-the-records" className="gov-section gov-ask" aria-labelledby="gov-ask-title">
      <div className="sb-section-header gov-section-head gov-section-head--flush">
        <h2 id="gov-ask-title" className="sb-section-title">Ask the Records</h2>
      </div>

      <div className="gov-ask-card">
        {/* City picker — always visible at the top of the card */}
        <div className="gov-ask-bar">
          <label className="gov-ask-label" htmlFor="gov-ask-city">City</label>
          <div className="gov-ask-select is-set">
            <select
              id="gov-ask-city"
              value={city}
              onChange={(event) => {
                const nextCity = COUNCIL_CITIES.find((candidate) => candidate === event.target.value);
                if (nextCity) onCityChange(nextCity);
                setQuery("");
              }}
            >
              {COUNCIL_CITIES.map((id) => (
                <option key={id} value={id}>{getCityName(id)}</option>
              ))}
            </select>
            <span className="gov-ask-caret" aria-hidden="true" />
          </div>
          {hasHistory && (
            <button
              type="button"
              className="sb-btn sb-btn--quiet gov-ask-clear"
              onClick={() => { setHistory((turns) => turns.filter((turn) => turn.city !== city)); inputRef.current?.focus(); }}
            >
              Clear chat
            </button>
          )}
        </div>

        {/* Messages area */}
        <div className="gov-ask-log" role="log" aria-label={`${cityName} records conversation`}>
          {!hasHistory && (
            <BotBubble>
              Search recent <strong>{cityName}</strong> council records for decisions on housing, budgets, parks, and more.
            </BotBubble>
          )}

          {!hasHistory && (
            <div className="gov-ask-starters">
              {STARTERS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  className="gov-pill"
                  onClick={() => ask(s.label, s.q)}
                  disabled={loading}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          {/* Chat history */}
          {visibleHistory.map((turn, i) => (
            <div key={turn.id} className="gov-ask-turn">
              {/* User bubble */}
              <div className="gov-ask-user">
                <p>{turn.question}</p>
              </div>

              {/* Bot response */}
              <BotBubble>
                {turn.error ? (
                  <span className="gov-ask-error">{turn.error}</span>
                ) : turn.answer === null ? (
                  <span className="gov-ask-status">
                    <span className="sb-spinner gov-ask-spinner" aria-hidden="true" />
                    Reading {getCityName(turn.city)} meetings…
                  </span>
                ) : (
                  <>
                    <div className="gov-ask-answer">{turn.answer}</div>

                    {turn.citations.length > 0 && (
                      <div className="gov-ask-sources-bar">
                        <button
                          type="button"
                          className="gov-pill gov-pill--sm"
                          aria-expanded={turn.showSources}
                          onClick={() => toggleSources(turn.id)}
                        >
                          {turn.showSources ? "▴ Hide sources" : `▾ ${turn.totalRecords > turn.citations.length ? `Top ${turn.citations.length} of ${turn.totalRecords}` : `${turn.citations.length}`} source${turn.citations.length === 1 ? "" : "s"}`}
                        </button>
                      </div>
                    )}

                    {turn.showSources && turn.citations.length > 0 && (
                      <div className="gov-ask-sources">
                        {turn.citations.map((c, j) => (
                          <SourceRow key={j} citation={c} city={turn.city} />
                        ))}
                      </div>
                    )}

                    {turn.followups.length > 0 && i === visibleHistory.length - 1 && !loading && (
                      <div className="gov-ask-next">
                        <div className="sb-eyebrow">Try next</div>
                        {turn.followups.map((f) => (
                          <button
                            key={f}
                            type="button"
                            className="gov-pill"
                            onClick={() => ask(f, f)}
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </BotBubble>
            </div>
          ))}

          <div ref={bottomRef} data-city={city} />
        </div>

        {/* Input bar */}
        <form onSubmit={handleSubmit} className="gov-ask-form">
          <input
            ref={inputRef}
            type="text"
            className="gov-ask-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Ask about ${cityName}…`}
            aria-label={`Ask about ${cityName} council records`}
            disabled={loading}
            maxLength={200}
          />
          <button
            type="submit"
            className="gov-ask-send"
            disabled={!canSubmit}
            aria-label="Send"
          >
            ↑
          </button>
        </form>
      </div>

      <p className="gov-ask-note">
        Answers come from real council records via{" "}
        <a href="https://stoa.works" target="_blank" rel="noopener noreferrer">Stoa</a>.
        Always double-check before quoting.
      </p>
    </section>
  );
}

// ── Helpers ────────────────────────────────────────────────────────────────

function BotBubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="gov-ask-msg">
      <div className="gov-ask-avatar" aria-hidden="true">🏛️</div>
      <div className="gov-ask-bubble">{children}</div>
    </div>
  );
}

function SourceRow({ citation, city }: { citation: Citation; city: City }) {
  return (
    <div className="gov-ask-source">
      <div className="gov-ask-source-meta">
        <span className="gov-ask-source-city">{getCityName(city)}</span>
        <span className="gov-ask-source-date">{formatDate(citation.date)}</span>
        <span className="gov-ask-source-sep" aria-hidden="true">·</span>
        <span>{abbrevType(citation.meetingType)}</span>
        {citation.topic && citation.topic !== "General" && (
          <>
            <span className="gov-ask-source-sep" aria-hidden="true">·</span>
            <span className="gov-ask-source-topic">{citation.topic}</span>
          </>
        )}
      </div>
      {citation.title && <div className="gov-ask-source-title">{citation.title}</div>}
      {citation.excerpt && <div className="gov-ask-source-excerpt">{citation.excerpt}</div>}
      {citation.sourceUrl ? (
        <a href={citation.sourceUrl} target="_blank" rel="noopener noreferrer" className="gov-ask-source-link">
          View source ↗
        </a>
      ) : (
        <a href={`/gov/${city}`} className="gov-ask-source-link">{getCityName(city)} agendas and minutes →</a>
      )}
    </div>
  );
}
