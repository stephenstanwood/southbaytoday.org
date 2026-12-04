import type { APIRoute } from "astro";
import { SOUTH_BAY_CITIES, type CityConfig } from "../../../lib/south-bay/cities";
import { eventRss } from "../../../lib/south-bay/eventRss.server";

export const getStaticPaths = () =>
  SOUTH_BAY_CITIES.map((city) => ({ params: { slug: city.id }, props: { city } }));

export const GET: APIRoute<{ city: CityConfig }> = ({ props }) => eventRss(props.city);
