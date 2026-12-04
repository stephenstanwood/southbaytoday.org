import { head, list } from "@vercel/blob";
import { decodeHTML } from "entities";

export const NEWSLETTER_SITE_URL = "https://southbaytoday.org";
export const NEWSLETTER_INDEX_CACHE = "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";
export const RECENT_NEWSLETTER_COUNT = 7;

const FALLBACK_BLOB_BASE_URL = "https://x92cgaghviaolmmg.public.blob.vercel-storage.com";
const ISSUE_PATH = /^newsletters\/(\d{4}-\d{2}-\d{2})\.html$/;
const LIST_TTL_MS = 60_000;

interface ArchivedIssue {
  date: string;
  lastmod: string;
  url: string;
}

let cachedList: { issues: ArchivedIssue[]; expiresAt: number } | undefined;
let pendingList: Promise<ArchivedIssue[]> | undefined;
const leadCache = new Map<string, Promise<string | null>>();

function archiveToken() {
  return import.meta.env?.BLOB_READ_WRITE_TOKEN || process.env.BLOB_READ_WRITE_TOKEN;
}

export function formatNewsletterDate(date: string, options: Intl.DateTimeFormatOptions) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
}

export function newsletterDateFromSlug(slug: string | undefined) {
  const date = (slug || "").replace(/\.html$/i, "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const parsed = new Date(`${date}T12:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : null;
}

async function refreshArchiveList(): Promise<ArchivedIssue[]> {
  const token = archiveToken();
  if (!token) throw new Error("Newsletter archive listing is unavailable");

  const byDate = new Map<string, ArchivedIssue>();
  const abortSignal = AbortSignal.timeout(4000);
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: "newsletters/", limit: 1000, cursor, token, abortSignal });
    for (const blob of page.blobs) {
      const date = newsletterDateFromSlug(blob.pathname.match(ISSUE_PATH)?.[1]);
      if (!date) continue;
      const lastmod = blob.uploadedAt.toISOString();
      const previous = byDate.get(date);
      if (!previous || lastmod > previous.lastmod) byDate.set(date, { date, lastmod, url: blob.url });
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
}

/** One paginated list for the archive, its sitemap and adjacent issue links. */
export function listArchivedNewsletterIssues(): Promise<ArchivedIssue[]> {
  if (cachedList && cachedList.expiresAt > Date.now()) return Promise.resolve(cachedList.issues);
  pendingList ??= refreshArchiveList().then((issues) => {
    cachedList = { issues, expiresAt: Date.now() + LIST_TTL_MS };
    return issues;
  }).finally(() => { pendingList = undefined; });
  return pendingList;
}

export async function archivedNewsletterUrl(date: string, issues: ArchivedIssue[] | null): Promise<string> {
  const listed = issues?.find((issue) => issue.date === date);
  if (listed) return listed.url;

  const pathname = `newsletters/${date}.html`;
  const token = archiveToken();
  if (token) {
    try {
      return (await head(pathname, { token, abortSignal: AbortSignal.timeout(2000) })).url;
    } catch {
      // The stable public URL also works while the list is catching up.
    }
  }
  const base = (import.meta.env?.BLOB_PUBLIC_BASE_URL || process.env.BLOB_PUBLIC_BASE_URL || FALLBACK_BLOB_BASE_URL)
    .replace(/\/+$/, "");
  return `${base}/${pathname}`;
}

export function adjacentNewsletterDates(date: string, issues: ArchivedIssue[]) {
  return {
    previous: issues.find((issue) => issue.date < date)?.date,
    next: issues.findLast((issue) => issue.date > date)?.date,
  };
}

function leadText(value = "") {
  return decodeHTML(value).replace(/\s+/g, " ").trim();
}

function shortenLead(lead: string) {
  const limit = 156;
  if (lead.length <= limit) return lead;
  const start = lead.slice(0, limit);
  const lastSpace = start.lastIndexOf(" ");
  return `${(lastSpace > 0 ? start.slice(0, lastSpace) : start).replace(/[,:;]$/, "")}…`;
}

/** Extract the lead already published with the issue, including older email layouts. */
export function archivedNewsletterLead(html: string) {
  let description = "";
  const headHtml = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] || "";
  for (const [meta] of headHtml.matchAll(/<meta\b(?:[^"'>]|"[^"]*"|'[^']*')*>/gi)) {
    if (!/\sname\s*=\s*(["'])description\1/i.test(meta)) continue;
    description = leadText(meta.match(/\scontent\s*=\s*(["'])(.*?)\1/is)?.[2]);
    break;
  }
  if (description && !/^A morning South Bay briefing with the field guide\b/i.test(description)) {
    return shortenLead(description);
  }

  // Early issues predate the description tag. Some newer, unedited issues
  // only carry the general newsletter description. Keep the text from the issue.
  const briefing = leadText(html.match(/<div style="font-size:16px;line-height:1\.6;color:#1a1a2e;">([^<]+)<\/div>/i)?.[1]);
  if (briefing) return shortenLead(briefing);
  const pick = leadText(html.match(/>\s*Tonight(?:'|’|&#39;|&apos;)s pick\s*<\/div>\s*<div\b[^>]*>([^<]+)<\/div>/i)?.[1]);
  return pick ? shortenLead(`Tonight’s pick: ${pick}`) : "";
}

export function readArchivedNewsletterLead(issue: ArchivedIssue): Promise<string | null> {
  const key = `${issue.url} ${issue.lastmod}`;
  const cached = leadCache.get(key);
  if (cached) return cached;

  const firstKey = leadCache.keys().next().value;
  if (firstKey && leadCache.size >= RECENT_NEWSLETTER_COUNT * 2) leadCache.delete(firstKey);

  // The preheader and lead are near the start. Avoid downloading a whole
  // issue for each preview, and leave the date usable if one read fails.
  const pending = fetch(issue.url, {
    headers: { Accept: "text/html", Range: "bytes=0-16383" },
    signal: AbortSignal.timeout(2000),
  }).then(async (response) => {
    if (!response.ok) throw new Error(`Newsletter lead unavailable (${response.status})`);
    return archivedNewsletterLead(await response.text());
  }).catch(() => {
    if (leadCache.get(key) === pending) leadCache.delete(key);
    return null;
  });
  leadCache.set(key, pending);
  return pending;
}
