export const prerender = false;

import type { APIRoute } from "astro";
import { listArchivedNewsletterIssues, NEWSLETTER_INDEX_CACHE, NEWSLETTER_SITE_URL } from "../lib/south-bay/newsletterArchive";

function renderSitemap(entries: Array<{ date: string; lastmod: string }>): string {
  const urls = entries.map(({ date, lastmod }) => [
    "  <url>",
    `    <loc>${NEWSLETTER_SITE_URL}/newsletters/${date}</loc>`,
    `    <lastmod>${lastmod}</lastmod>`,
    "  </url>",
  ].join("\n"));

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
}

export const GET: APIRoute = async () => {
  try {
    const xml = renderSitemap((await listArchivedNewsletterIssues()).toReversed());
    return new Response(xml, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": NEWSLETTER_INDEX_CACHE,
      },
    });
  } catch {
    return new Response("Newsletter sitemap temporarily unavailable", {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
};
