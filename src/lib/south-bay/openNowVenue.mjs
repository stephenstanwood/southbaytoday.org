import { isPlaceTemporarilyUnavailable } from "./placeAvailability.mjs";

const appointmentTypes = new Set([
  "auditorium", "performing_arts_theater", "concert_hall", "amphitheatre", "movie_theater",
  "school", "primary_school", "secondary_school", "kindergarten", "educational_institution",
  "art_studio", "yoga_studio", "dance_school", "gym", "fitness_center", "medical_clinic",
  "skin_care_clinic", "spa", "massage_spa", "massage", "beauty_salon", "child_care_agency",
  "summer_camp_organizer", "childrens_camp",
]);

function normalizeCity(value) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase().replace(/\s+/g, "-");
}

/** Recommend a public drop-in venue with a verified address in this city. */
export function isOpenNowVenue(place, city) {
  if (!place.name || isPlaceTemporarilyUnavailable(place) || (!place.mapsUrl && !place.url)) return false;
  if (place.city && place.city !== city) return false;

  const addressCity = String(place.address ?? "").match(/,\s*([^,]+),\s*CA\s+\d{5}(?:-\d{4})?(?:,\s*(?:USA|United States))?\s*$/i)?.[1];
  if (!addressCity || normalizeCity(addressCity) !== city) return false;

  if (place.category === "wellness" || /\b(?:ymca|academy|school|head spa|pottery studio|private club)\b/i.test(place.name)) return false;
  const displayType = String(place.displayType ?? "").toLowerCase().replace(/\s+/g, "_");
  return ![place.primaryType, displayType, ...(place.types ?? [])].some((type) => appointmentTypes.has(type));
}
