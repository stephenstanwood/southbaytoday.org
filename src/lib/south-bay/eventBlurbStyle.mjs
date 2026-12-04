const TEMPLATE_OPENING = /^(?:attend|catch|check out|drop by|enjoy|experience|explore|head to|join|see|stop by|take in|visit|watch)\b/i;
const TEMPLATE_WORDS = new Set(
  ("a an and arts at attend away by campus catch check city community concert drop edition enjoy event " +
    "experience explore festival film for head in join live local market musical of on out performance play " +
    "program recital screening see session show stop take talk the theater this to unfolds unfold visit " +
    "watch with workshop").split(" "),
);

function phrase(value) {
  return String(value ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function isStanfordVenue(event) {
  return /^stanford$/i.test(event.locality ?? "") ||
    /\bstanford(?: university)?[\s,]+(?:ca|california)\b/i.test(event.address ?? "");
}

export function eventBlurbStyleConflict(blurb, event) {
  if (!blurb) return null;
  if (/\bPalo Alto campus\b/i.test(blurb) && isStanfordVenue(event)) return "Stanford venue called the Palo Alto campus";
  if (!TEMPLATE_OPENING.test(blurb)) return null;

  const title = phrase(event.title);
  const venue = phrase(event.venue);
  const text = ` ${phrase(blurb)} `;
  if (!title || !venue || !text.includes(` ${title} `) || !text.includes(` ${venue} `)) return null;

  // A title and venue can provide context. The blurb still needs a detail
  // beyond those fields and the activity category.
  let remainder = text;
  for (const part of [title, venue, phrase(event.city), phrase(event.locality), phrase(event.category), "stanford"]) {
    if (part) remainder = remainder.replace(` ${part} `, " ");
  }
  return remainder.trim().split(/\s+/).every((word) => !word || TEMPLATE_WORDS.has(word))
    ? "template repeats the title and venue"
    : null;
}

/** Remove stale templated copy before another editorial refresh can replace it. */
export function displayEventBlurb(event) {
  if (!event.blurb) return undefined;
  const blurb = isStanfordVenue(event) ? event.blurb.replace(/\bPalo Alto campus\b/gi, "Stanford campus") : event.blurb;
  return eventBlurbStyleConflict(blurb, event) ? undefined : blurb;
}
