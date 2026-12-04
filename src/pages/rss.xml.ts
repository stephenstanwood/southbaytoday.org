import { eventRss } from "../lib/south-bay/eventRss.server";

export const prerender = true;
export const GET = () => eventRss();
