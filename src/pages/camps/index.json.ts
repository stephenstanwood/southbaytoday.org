import index from "../../data/south-bay/camp-finder-index.json";
export function GET() {
  return new Response(JSON.stringify(index), {headers: {"Content-Type": "application/json"}});
}
