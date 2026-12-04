import { CAMPS, addressLines } from "../../lib/south-bay/campFinder";
import points from "../../data/south-bay/camp-map-points.json";
export function GET() {
  const sites = Object.fromEntries(CAMPS.programs.map(p => [p.id, addressLines(p)]));
  return new Response(JSON.stringify({sites,points}), {headers: {"Content-Type": "application/json"}});
}
