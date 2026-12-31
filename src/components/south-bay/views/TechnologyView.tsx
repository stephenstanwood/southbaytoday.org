import { useState, useEffect, useRef, type ReactNode } from "react";
import { CompanyLogo } from "../CompanyLogo";
import PageHero from "../PageHero";
import { urlToDomain, LOGO_DOMAIN_BY_ID, LOGO_URL_BY_ID } from "../../../lib/south-bay/tech-logos";
import { fundingDateLabel, isFreshRound } from "../../../lib/south-bay/fundingAge";
import { fundingAmountMillions, fundingHeadlineSummary, fundingStage } from "../../../lib/south-bay/techFunding";
import { calendarDaysAgo, useTodayPT } from "../../../lib/south-bay/useTodayPT";
import {
  TECH_COMPANIES,
  RANKED_TECH_EMPLOYERS,
  TECH_PULSE,
  CATEGORY_LABELS,
  SCC_SPOTLIGHT,
  RECENTLY_FUNDED,
  type TechCompany,
  type TechCompanyWithJobsEstimate,
  type SccTechSpotlight,
  type RecentlyFunded,
} from "../../../data/south-bay/tech-companies";

// RECENTLY_FUNDED widens its category to include "medtech" and "eda" — labels
// not present in CATEGORY_LABELS would render as raw lowercase keys.
const EXTRA_CATEGORY_LABELS: Record<string, string> = {
  medtech: "Medtech",
  eda: "EDA",
};

function labelForCategory(c: string): string {
  return (
    (CATEGORY_LABELS as Record<string, string>)[c] ??
    EXTRA_CATEGORY_LABELS[c] ??
    c
  );
}

// ── Logo resolvers per data type ───────────────────────────────────────────
// Returns both the cascade domain and an optional pinned high-res URL. The
// directUrl wins over the cascade when set (used for hard-to-resolve brands).

interface LogoInfo {
  domain: string;
  directUrl?: string;
}

function logoForCompany(c: TechCompany): LogoInfo {
  return {
    domain: LOGO_DOMAIN_BY_ID[c.id] || urlToDomain(c.careersUrl),
    directUrl: LOGO_URL_BY_ID[c.id],
  };
}
function logoForSpotlight(c: SccTechSpotlight): LogoInfo {
  return {
    domain: LOGO_DOMAIN_BY_ID[c.id] || urlToDomain(c.url),
    directUrl: LOGO_URL_BY_ID[c.id],
  };
}
function logoForFunded(c: RecentlyFunded): LogoInfo {
  return {
    domain: LOGO_DOMAIN_BY_ID[c.id] || urlToDomain(c.url),
    directUrl: LOGO_URL_BY_ID[c.id],
  };
}
// ── Top Employers ────────────────────────────────────────────────────────

function TopEmployersLeaderboard() {
  const top = RANKED_TECH_EMPLOYERS.slice(0, 12);
  const max = Math.max(...top.map((c) => c.sccEmployeesK));

  return (
    <div className="tech-leaderboard">
      <ol className="tech-leaderboard-list" role="list">
        {top.map((c, i) => {
          const widthPct = (c.sccEmployeesK / max) * 100;
          const isLink = !!c.careersUrl;
          const innerContent = (
            <>
              <span className="tech-leaderboard-rank" aria-hidden="true">{i + 1}</span>
              <CompanyLogo
                {...logoForCompany(c)}
                name={c.name}
                size={36}
                fallbackColor={c.color}
                borderRadius={10}
                className="tech-leaderboard-logo"
              />
              <span className="tech-leaderboard-info">
                <span className="tech-leaderboard-name">
                  {c.name}
                  {isLink && <span className="tech-leaderboard-arrow-out" aria-hidden="true">↗</span>}
                </span>
                <span className="tech-leaderboard-meta">
                  {c.city} · {CATEGORY_LABELS[c.category]}
                </span>
              </span>
              <span className="tech-leaderboard-bar-wrap" aria-hidden="true">
                <span
                  className="tech-leaderboard-bar"
                  style={{ width: `${widthPct}%` }}
                />
              </span>
              <span className="tech-leaderboard-num">
                <span>{c.sccEmployeesK.toLocaleString("en-US")}K</span>
                {c.jobsEstimateScope && <span className="tech-job-scope">{c.jobsEstimateScope}</span>}
              </span>
            </>
          );
          return (
            <li key={c.id}>
              {isLink ? (
                <a
                  href={c.careersUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tech-leaderboard-row"
                >
                  {innerContent}
                </a>
              ) : (
                <div className="tech-leaderboard-row">{innerContent}</div>
              )}
            </li>
          );
        })}
      </ol>
      <p className="tech-leaderboard-footnote">
        Estimates cover known worksites in Santa Clara County. Some figures cover a single city.
      </p>
    </div>
  );
}

// ── Major company profiles ────────────────────────────────────────────────

function CompanyCard({ company }: { company: TechCompanyWithJobsEstimate }) {
  return (
    <article className="tech-card">
      <header className="tech-card-header">
        <CompanyLogo
          {...logoForCompany(company)}
          name={company.name}
          size={52}
          fallbackColor={company.color}
          borderRadius={10}
        />
        <div className="tech-card-id">
          <h3 className="tech-card-name">
            {company.careersUrl ? (
              <a href={company.careersUrl} className="tech-card-link" target="_blank" rel="noopener noreferrer" aria-label={`${company.name} careers`}>
                {company.name} <span className="tech-card-out" aria-hidden="true">↗</span>
              </a>
            ) : (
              <span>{company.name}</span>
            )}
            {company.ticker && (
              <span className="tech-card-ticker">{company.ticker}</span>
            )}
          </h3>
          <div className="tech-card-meta">
            <span className="tech-card-city">{company.city}</span>
            <span className="tech-card-dot" aria-hidden="true">·</span>
            <span className="tech-card-category">{CATEGORY_LABELS[company.category]}</span>
          </div>
        </div>
      </header>

      <p className="tech-card-desc">{company.description}</p>

      <div className="tech-card-jobs">
        <div className="tech-card-stat">
          <span className="tech-card-stat-value">{company.sccEmployeesK.toLocaleString("en-US")}K</span>
          <span className="tech-card-stat-label">Estimated jobs</span>
          {company.jobsEstimateScope && <span className="tech-job-scope">{company.jobsEstimateScope}</span>}
        </div>
        <p className="tech-card-workforce-note">{company.workforceNote}</p>
      </div>

      <ul className="tech-card-highlights">
        {company.highlights.map((h, i) => (
          <li key={i}>{h}</li>
        ))}
      </ul>
    </article>
  );
}

// ── Spotlight card (More South Bay Tech) ──────────────────────────────────

const STAGE_LABELS: Record<SccTechSpotlight["stage"], string> = {
  public: "Public",
  growth: "Growth",
  startup: "Startup",
};

// Stage chips share the funding-round tones: early = gold, later = teal.
const STAGE_TONE: Record<SccTechSpotlight["stage"], string> = {
  startup: "gold",
  growth: "teal",
  public: "neutral",
};

function SpotlightCard({ company }: { company: SccTechSpotlight }) {
  return (
    <a
      href={company.url}
      target="_blank"
      rel="noopener noreferrer"
      className="tech-spotlight-card"
    >
      <div className="tech-spotlight-header">
        <CompanyLogo
          {...logoForSpotlight(company)}
          name={company.name}
          size={44}
          fallbackColor={company.color}
          borderRadius={10}
        />
        <div className="tech-spotlight-id">
          <h3 className="tech-spotlight-name">
            {company.name} <span className="tech-spotlight-arrow" aria-hidden="true">↗</span>
          </h3>
          <div className="tech-spotlight-meta">{company.city} · {labelForCategory(company.category)}</div>
        </div>
        <span className={`tech-chip tech-chip--${STAGE_TONE[company.stage]}`}>
          {STAGE_LABELS[company.stage]}
        </span>
      </div>
      <p className="tech-spotlight-tagline">{company.tagline}</p>
      <div className="tech-spotlight-employees">{company.employeesNote}</div>
    </a>
  );
}

function WorkforceRow({ company }: { company: TechCompany }) {
  const content = (
    <>
      <CompanyLogo
        {...logoForCompany(company)}
        name={company.name}
        size={32}
        fallbackColor={company.color}
        borderRadius={6}
        className="tech-workforce-logo"
      />
      <span className="tech-workforce-title">
        <span className="tech-workforce-name">
          {company.name}
          {company.careersUrl ? <span className="tech-workforce-out" aria-hidden="true">↗</span> : null}
        </span>
        <span className="tech-workforce-city">{company.city}</span>
      </span>
      <span className="tech-workforce-note">{company.workforceNote}</span>
    </>
  );

  return company.careersUrl ? (
    <a
      href={company.careersUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="tech-workforce-row"
    >
      {content}
    </a>
  ) : (
    <div className="tech-workforce-row">{content}</div>
  );
}

// ── Recently Funded ───────────────────────────────────────────────────────

function roundTone(round: string): "gold" | "violet" | "teal" | "neutral" {
  const stage = fundingStage(round);
  if (stage === "Seed" || stage === "Pre-seed" || stage === "Pre-Series A") return "gold";
  if (/^Series [ABC]/.test(stage)) return "violet";
  if (/^Series [D-Z]/.test(stage) || stage === "Growth") return "teal";
  return "neutral";
}

function RoundBadge({ round }: { round: string }) {
  return <span className={`tech-chip tech-chip--${roundTone(round)}`}>{round}</span>;
}

function RecentlyFundedCard({ company, todayIso }: { company: RecentlyFunded; todayIso: string }) {
  // Pacific calendar-day arithmetic lives in fundingAge.ts so it is testable
  // without a DOM (same split as postAge.ts). See that file for the noon-anchor
  // bug this replaced: every card read a day younger all morning.
  const daysAgo = calendarDaysAgo(company.date, todayIso);
  const isFresh = isFreshRound(daysAgo);
  const dateLabel = fundingDateLabel(company.date, todayIso);
  const undisclosed = fundingAmountMillions(company.amount) === null;

  // Long blurbs open clamped with a Read more toggle. The first render guesses
  // from length (same on server and client); after mount the real overflow
  // decides whether the toggle is needed at this width.
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(company.tagline.length > 220);
  const blurbRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = blurbRef.current;
    if (!el || expanded) return;
    const check = () => setClamped(el.scrollHeight > el.clientHeight + 1);
    check();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [expanded]);
  const blurbId = `tech-funded-${company.id}-${company.date}`;

  return (
    <article className={`tech-funded-row${expanded ? " is-expanded" : ""}`}>
      <CompanyLogo
        {...logoForFunded(company)}
        name={company.name}
        size={44}
        fallbackColor={company.color}
        borderRadius={10}
        className="tech-funded-logo"
      />
      <div className="tech-funded-facts">
        <h3 className="tech-funded-name">
          <a
            href={company.url}
            target="_blank"
            rel="noopener noreferrer"
            className="tech-funded-link"
          >
            {company.name}
            <span className="tech-funded-out" aria-hidden="true">↗</span>
          </a>
          {isFresh && (
            <span
              className="tech-chip tech-chip--new"
              title={`Announced ${daysAgo === 0 ? "today" : daysAgo === 1 ? "yesterday" : `${daysAgo} days ago`}`}
            >
              New
            </span>
          )}
        </h3>
        <div className={`tech-funded-amount${undisclosed ? " is-undisclosed" : ""}`}>
          {company.amount}
        </div>
        <div className="tech-funded-meta">
          <RoundBadge round={company.round} />
          <span className="tech-funded-where">
            <span>{company.city}</span>{"\u00a0· "}
            <span>{labelForCategory(company.category)}</span>{"\u00a0· "}
            <time dateTime={company.date}>{dateLabel}</time>
          </span>
        </div>
      </div>
      <div className="tech-funded-blurb">
        <p className="tech-funded-summary" id={blurbId} ref={blurbRef}>
          {company.tagline}
        </p>
        {(clamped || expanded) && (
          <button
            type="button"
            className="tech-funded-more"
            aria-expanded={expanded}
            aria-controls={blurbId}
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? "Show less" : "Read more"}
          </button>
        )}
      </div>
    </article>
  );
}

// ── Main view ─────────────────────────────────────────────────────────────

const FILTER_FIELDS = [
  { key: "city", label: "City", all: "All cities" },
  { key: "category", label: "Category", all: "All categories" },
  { key: "stage", label: "Stage", all: "All stages" },
] as const;
const EMPTY_FILTERS = { city: "", category: "", stage: "" };

interface TechDirectoryProps<T> {
  id: string;
  rows: readonly T[];
  stageOf: (row: T) => string;
  previewSize: number;
  item: string;
  items: string;
  children: (visible: T[]) => ReactNode;
}

function TechDirectory<T extends Pick<RecentlyFunded, "city" | "category">>({
  id, rows, stageOf, previewSize, item, items, children,
}: TechDirectoryProps<T>) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [showAll, setShowAll] = useState(false);
  const citySelect = useRef<HTMLSelectElement>(null);
  const groupValue = (row: T, key: keyof typeof filters) =>
    key === "stage" ? stageOf(row) : row[key];
  const matches = rows.filter((row) => FILTER_FIELDS.every(({ key }) =>
    !filters[key] || groupValue(row, key) === filters[key],
  ));
  const visible = showAll ? matches : matches.slice(0, previewSize);
  const filtered = Object.values(filters).some(Boolean);
  const countLabel = `${matches.length} ${matches.length === 1 ? item : items}`;

  return (
    <div className="tech-directory">
      <div className="tech-filters" role="group" aria-label={`Filter ${items}`}>
        {FILTER_FIELDS.map(({ key, label, all }) => {
          const options = [...new Set(rows.map((row) => groupValue(row, key)))].map((value) => ({
            value,
            label: key === "category" ? labelForCategory(value) : value,
          })).sort((a, b) => a.label.localeCompare(b.label, "en-US"));
          return (
            <label className="tech-filter" key={key}>
              <span>{label}</span>
              <select
                ref={key === "city" ? citySelect : undefined}
                value={filters[key]}
                aria-controls={id}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  setFilters((current) => ({ ...current, [key]: value }));
                }}
              >
                <option value="">{all}</option>
                {options.map(({ value, label: optionLabel }) => <option value={value} key={value}>{optionLabel}</option>)}
              </select>
            </label>
          );
        })}
      </div>
      <div className="tech-directory-actions">
        <p className="tech-directory-count" role="status">
          {matches.length === 0
            ? (filtered ? `No ${items} match these filters.` : `No ${items} to show yet.`)
            : `Showing ${visible.length < matches.length ? `${visible.length} of ` : ""}${countLabel}`}
        </p>
        {filtered && (
          <button
            type="button"
            className="tech-filter-reset"
            onClick={() => {
              setFilters(EMPTY_FILTERS);
              citySelect.current?.focus();
            }}
          >
            Clear filters
          </button>
        )}
        {matches.length > previewSize && (
          <button
            type="button"
            className="sb-btn sb-btn--quiet tech-show-all"
            aria-expanded={showAll}
            aria-controls={id}
            onClick={() => setShowAll((current) => !current)}
          >
            {showAll ? `Show fewer ${items}` : `Show all ${countLabel}`}
          </button>
        )}
      </div>
      <div id={id}>{visible.length > 0 && children(visible)}</div>
    </div>
  );
}

const fundedByDate = [...RECENTLY_FUNDED].sort((a, b) => b.date.localeCompare(a.date));

function FundingHighlightsSection({ todayIso }: { todayIso: string }) {
  const rounds = fundedByDate.filter(({ date }) => date <= todayIso);

  return (
    <section className="tech-section" aria-labelledby="tech-funded-title">
      <div className="tech-section-head">
        <h2 id="tech-funded-title" className="tech-section-title">Recently Funded</h2>
        <span className="tech-section-note">
          Latest public rounds · South Bay startups
        </span>
      </div>
      <TechDirectory id="tech-funded-results" rows={rounds} stageOf={(row) => fundingStage(row.round)} previewSize={8} item="round" items="rounds">
        {(visible) => (
          <ul className="tech-funded-list" role="list">
            {visible.map((company) => (
              <li key={`${company.id}-${company.date}`}>
                <RecentlyFundedCard company={company} todayIso={todayIso} />
              </li>
            ))}
          </ul>
        )}
      </TechDirectory>
    </section>
  );
}

const topCompanies = RANKED_TECH_EMPLOYERS.slice(0, 8);
const profiledIds = new Set(topCompanies.map(({ id }) => id));
const workforceCompanies = TECH_COMPANIES.filter(({ id }) => !profiledIds.has(id));

function WorkforceUpdates() {
  if (workforceCompanies.length === 0) return null;
  return (
    <section className="tech-section" aria-labelledby="tech-workforce-title">
      <div className="tech-section-head">
        <h2 id="tech-workforce-title" className="tech-section-title">Workforce and Company Updates</h2>
      </div>
      <ul className="tech-workforce-grid" role="list">
        {workforceCompanies.map((company) => (
          <li key={company.id} className="tech-workforce-column">
            <WorkforceRow company={company} />
          </li>
        ))}
      </ul>
    </section>
  );
}

const startupSpotlight = SCC_SPOTLIGHT.filter(({ stage }) => stage === "startup")
  .concat(SCC_SPOTLIGHT.filter(({ stage }) => stage === "growth"));

function SpotlightHighlightsSection() {
  return (
    <section className="tech-section" aria-labelledby="tech-spotlight-title">
      <div className="tech-section-head">
        <h2 id="tech-spotlight-title" className="tech-section-title">Smaller, But Notable</h2>
        <span className="tech-section-note">
          South Bay startups and growth companies
        </span>
      </div>
      <TechDirectory id="tech-spotlight-results" rows={startupSpotlight} stageOf={(row) => STAGE_LABELS[row.stage]} previewSize={12} item="company" items="companies">
        {(visible) => (
          <div className="tech-spotlight-grid">
            {visible.map((company) => <SpotlightCard key={company.id} company={company} />)}
          </div>
        )}
      </TechDirectory>
    </section>
  );
}

export default function TechnologyView({ buildDayPt }: { buildDayPt?: string }) {
  // Funding ages count from the build's day while hydrating, then from the
  // reader's (useTodayPT).
  const todayIso = useTodayPT(buildDayPt);
  const { year, roundCount, total, leadingCategory } = fundingHeadlineSummary(fundedByDate, todayIso);
  const pulseStats = [
    ...TECH_PULSE,
    {
      value: total ?? "—",
      label: `Raised in ${year}`,
      note: roundCount > 0
        ? `${roundCount} tracked ${roundCount === 1 ? "round" : "rounds"} · Disclosed amounts only`
        : "No rounds tracked yet",
    },
    {
      value: leadingCategory ? labelForCategory(leadingCategory[0]) : "—",
      label: "Most active funding category",
      note: leadingCategory
        ? `${leadingCategory[1]} ${leadingCategory[1] === 1 ? "round" : "rounds"} in ${year}`
        : "Based on rounds announced this year",
    },
  ];

  return (
    <div className="tech-view">
      <PageHero
        eyebrow="South Bay / Tech Desk"
        title="Technology"
        description="A readable snapshot of the companies, jobs, and funding rounds shaping the local tech economy."
        note="Santa Clara County employment estimates · Funding tracked through today · Not affiliated with any company listed"
        // --sb-teal (#22C6D3) is only ~2.1:1 on the hero background as text —
        // darkened within the same teal family to #0E7490 (~5.4:1) for the kicker.
        accent="#0E7490"
        stats={pulseStats}
      />

      <section className="tech-section" aria-labelledby="tech-anchor-title">
        <div className="tech-section-head">
          <h2 id="tech-anchor-title" className="tech-section-title">Anchor Employers</h2>
          <span className="tech-section-note">
            Ranked by estimated jobs in Santa Clara County
          </span>
        </div>
        <TopEmployersLeaderboard />
      </section>

      <FundingHighlightsSection todayIso={todayIso} />

      <section className="tech-section" aria-labelledby="tech-profiles-title">
        <div className="tech-section-head">
          <h2 id="tech-profiles-title" className="tech-section-title">Major Company Profiles</h2>
          <span className="tech-section-note">The largest local employers, trimmed to the essentials</span>
        </div>
        <div className="tech-grid">
          {topCompanies.map((company) => (
            <CompanyCard key={company.id} company={company} />
          ))}
        </div>
      </section>

      <WorkforceUpdates />
      <SpotlightHighlightsSection />

      <p className="tech-footer-note">
        Employment figures are Santa Clara County estimates based on sources from different years,
        including city and campus headcount reports, company filings, EDD data, and news coverage. Global headcounts are
        much larger. South Bay Today is not affiliated with any company listed and this is not
        investment advice.
      </p>
    </div>
  );
}
