import type { APIRoute } from "astro";
import { errJson, okJson } from "../../../lib/apiHelpers";
import { COUNCIL_CITIES, type DigestData } from "../../../lib/south-bay/councilData";
import digests from "../../../data/south-bay/digests.json";
import type { City } from "../../../lib/south-bay/types";

export const prerender = false;

const publishedDigests: Partial<Record<City, DigestData>> = digests;

/** Serve the same published snapshot as the Government pages. */
export const GET: APIRoute = ({ url }) => {
  const city = url.searchParams.get("city");
  if (!city) return okJson({ cities: COUNCIL_CITIES });

  const match = COUNCIL_CITIES.find((candidate) => candidate === city);
  const digest = match ? publishedDigests[match] : undefined;
  return digest ? okJson(digest) : errJson("No digest on file for this city.", 404);
};
