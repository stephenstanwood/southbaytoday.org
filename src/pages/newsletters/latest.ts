import type { APIRoute } from "astro";
import { listArchivedNewsletterIssues } from "../../lib/south-bay/newsletterArchive";

export const prerender = false;
export const GET: APIRoute = async () => {
  // Before the morning issue is published, keep the homepage link useful.
  let date;
  try {
    date = (await listArchivedNewsletterIssues())[0]?.date;
  } catch {
    // The archive landing page includes the subscription and availability state.
  }
  return new Response(null, {
    status: 302,
    headers: {
      Location: date ? `/newsletters/${date}` : "/newsletters",
      "Cache-Control": date ? "public, max-age=60, s-maxage=300" : "no-store",
    },
  });
};
