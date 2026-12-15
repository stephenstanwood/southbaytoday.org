export const prerender = false;

import type { APIRoute } from "astro";
import { rewriteNewsletterEventThumbnails } from "../../lib/south-bay/newsletterEventThumbnails.mjs";
import { websiteSchema } from "../../lib/south-bay/websiteSchema";
import {
  adjacentNewsletterDates, archivedNewsletterLead, archivedNewsletterUrl, formatNewsletterDate,
  listArchivedNewsletterIssues, newsletterDateFromSlug, NEWSLETTER_SITE_URL,
} from "../../lib/south-bay/newsletterArchive";

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** "2026-09-22" → "Tuesday, September 22, 2026" (the email's own header format). */
function longDate(date: string): string {
  return formatNewsletterDate(date, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

// ── Archive chrome ──
// The issue carries its own masthead. Add only the web navigation and landmarks.
const ARCHIVE_STYLE = `
<style>
  .sbt-archive-bar, .sbt-archive-foot {
    box-sizing: border-box;
    max-width: 620px;
    margin: 0 auto;
    color: #2a1f47;
    background: #f7f6fb;
    font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
  }
  .sbt-archive-bar {
    padding: 8px 12px;
  }
  .sbt-archive-nav, .sbt-archive-adjacent {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
  }
  .sbt-archive-nav a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 9px;
    border-radius: 999px;
    color: inherit;
    font-size: 13px;
    font-weight: 650;
    text-decoration: none;
    white-space: nowrap;
  }
  .sbt-archive-nav a:hover {
    background: rgba(19, 7, 47, 0.06);
  }
  .sbt-archive-nav .sbt-archive-sub {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .sbt-archive-foot {
    padding: 8px 12px 24px;
    text-align: center;
    font-size: 13px;
  }
  .sbt-archive-foot a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    color: inherit;
    font-weight: 650;
    text-decoration: none;
  }
  .sbt-archive-foot a:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .sbt-archive-foot span {
    margin: 0 8px;
    opacity: 0.5;
  }
  .sbt-archive-bar a:focus-visible,
  .sbt-archive-foot a:focus-visible {
    outline: 2px solid rgba(135, 56, 245, 0.75);
    outline-offset: 2px;
  }
  .sbt-archive-heading {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  @media (max-width: 420px) {
    .sbt-archive-bar { padding-inline: 6px; }
    .sbt-archive-nav a { padding-inline: 7px; font-size: 12px; }
  }
  @media (prefers-color-scheme: dark) {
    .sbt-archive-bar, .sbt-archive-foot { background: #1f1f2b; color: #ececf3; }
    .sbt-archive-nav a:hover { background: rgba(255, 255, 255, 0.08); }
  }
</style>`;

// Old issues hotlink event photos from venue sites and social CDNs, and those
// links die (a theater redesigns, an Instagram URL's signature expires). A
// dead one becomes a quiet tile the size of the photo instead of a broken-
// image icon. Error events don't bubble, so this listens in the capture
// phase from <head>, before the email's images start loading.
const ARCHIVE_IMAGE_FALLBACK = `
<script>
  document.addEventListener("error", function (event) {
    var img = event.target;
    if (!img || img.tagName !== "IMG" || img.dataset.sbtDead) return;
    var original = img.dataset.sbtOriginalSrc;
    if (original) {
      delete img.dataset.sbtOriginalSrc;
      img.src = original;
      return;
    }
    img.dataset.sbtDead = "1";
    img.removeAttribute("srcset");
    img.alt = "";
    img.style.background = "linear-gradient(135deg, #f1edf8, #e9eef7)";
    img.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  }, true);
</script>`;

function archiveBar({ previous, next }: ReturnType<typeof adjacentNewsletterDates>): string {
  const previousLink = previous ? `<a href="/newsletters/${previous}" rel="prev" aria-label="Previous issue, ${esc(longDate(previous))}">← Previous</a>` : "";
  const nextLink = next ? `<a href="/newsletters/${next}" rel="next" aria-label="Next issue, ${esc(longDate(next))}">Next →</a>` : "";
  return `
<header class="sbt-archive-bar">
  <nav class="sbt-archive-nav" aria-label="Newsletter archive">
    <a href="/newsletters">All issues</a>
    <div class="sbt-archive-adjacent">${previousLink}${nextLink}</div>
    <a class="sbt-archive-sub" href="/newsletters#subscribe">Subscribe</a>
  </nav>
</header>`;
}

const ARCHIVE_FOOT = `
<footer class="sbt-archive-foot">
  <a href="/newsletters">← Back to the archive</a><span aria-hidden="true">·</span><a href="/">southbaytoday.org</a>
</footer>`;

function archiveMetaHtml(date: string, body: string, navigation: string): string {
  const pretty = longDate(date);
  const title = `South Bay Today — ${pretty}`;
  const description = archivedNewsletterLead(body) || `The South Bay Today newsletter for ${pretty}: the day's plan, what's new, and what city hall did.`;
  const canonical = `${NEWSLETTER_SITE_URL}/newsletters/${date}`;
  // Email layouts often use styled table cells instead of headings. Give the
  // web archive a main heading without modifying the stored, sent issue.
  const archiveHeading = /<h1\b/i.test(body) ? "" : `<h1 class="sbt-archive-heading">${esc(title)}</h1>`;
  const mainStart = `${navigation}<main>${archiveHeading}`;
  const mainEnd = `</main>${ARCHIVE_FOOT}`;

  // Newer issues already carry a full, issue-specific head (lede as the
  // description, poster as og:image). Only fill what's missing so we never
  // stack a second, blander og:title or description on top of theirs.
  const headMatch = body.match(/<head(?:\s[^>]*)?>([\s\S]*?)<\/head>/i);
  const existingHead = headMatch ? headMatch[1] : "";
  const has = (re: RegExp) => re.test(existingHead);
  const tags: string[] = [];
  if (!has(/<script\b[^>]*type=["']application\/ld\+json["']/i)) {
    tags.push(`<script type="application/ld+json">${websiteSchema}</script>`);
  }
  if (!has(/<meta[^>]+name=["']description["']/i)) tags.push(`<meta name="description" content="${esc(description)}">`);
  if (!has(/<meta[^>]+property=["']og:title["']/i)) tags.push(`<meta property="og:title" content="${esc(title)}">`);
  if (!has(/<meta[^>]+property=["']og:description["']/i)) tags.push(`<meta property="og:description" content="${esc(description)}">`);
  if (!has(/<meta[^>]+property=["']og:url["']/i)) tags.push(`<meta property="og:url" content="${esc(canonical)}">`);
  if (!has(/<meta[^>]+property=["']og:site_name["']/i)) tags.push(`<meta property="og:site_name" content="South Bay Today">`);
  if (!has(/<meta[^>]+property=["']og:type["']/i)) tags.push(`<meta property="og:type" content="article">`);
  if (!has(/<meta[^>]+name=["']twitter:title["']/i)) tags.push(`<meta name="twitter:title" content="${esc(title)}">`);
  if (!has(/<link[^>]+rel=["']canonical["']/i)) tags.push(`<link rel="canonical" href="${esc(canonical)}">`);
  tags.push(
    `<meta name="theme-color" content="#f7f6fb">`,
    `<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">`,
    `<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">`,
    `<link rel="stylesheet" href="/fonts/fonts.css">`,
  );
  const headAdditions = `\n${tags.join("\n")}${ARCHIVE_STYLE}${ARCHIVE_IMAGE_FALLBACK}\n`;

  if (/<\/head>/i.test(body) && /<body[^>]*>/i.test(body)) {
    let html = body.replace(/<\/head>/i, () => `${headAdditions}</head>`);
    html = html.replace(/<body[^>]*>/i, (open) => `${open}${mainStart}`);
    html = /<\/body>/i.test(html)
      ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, `${mainEnd}\n</body>`)
      : `${html}${mainEnd}`;
    return html;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
${headAdditions}
</head>
<body style="margin:0;background:#f7f6fb;">${mainStart}${body}${mainEnd}</body>
</html>`;
}

export const GET: APIRoute = async ({ params }) => {
  const date = newsletterDateFromSlug(params.slug);
  if (!date) return new Response("Not found", { status: 404 });

  const issues = await listArchivedNewsletterIssues().catch(() => null);
  try {
    const res = await fetch(await archivedNewsletterUrl(date, issues), {
      headers: { Accept: "text/html" },
      signal: AbortSignal.timeout(5000),
    });
    if (res.status === 404) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
    if (!res.ok) throw new Error(`Newsletter issue unavailable (${res.status})`);

    const navigation = archiveBar(adjacentNewsletterDates(date, issues || []));
    const html = archiveMetaHtml(date, rewriteNewsletterEventThumbnails(await res.text()), navigation);
    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": issues ? "public, max-age=300, s-maxage=300, stale-while-revalidate=86400" : "no-store",
      },
    });
  } catch {
    return new Response("Newsletter issue temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
  }
};
