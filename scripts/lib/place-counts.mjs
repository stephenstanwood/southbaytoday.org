// Count the final directory, including additions and removals since import.
// _meta.sourceCount and stats.apiRequests describe the original import.
export function placeCounts(places) {
  let curated = 0;
  const byCity = {};
  const byCategory = {};
  for (const place of places) {
    if (place.curated) curated++;
    byCity[place.city] = (byCity[place.city] ?? 0) + 1;
    byCategory[place.category] = (byCategory[place.category] ?? 0) + 1;
  }
  return { total: places.length, curated, googleOnly: places.length - curated, byCity, byCategory };
}
