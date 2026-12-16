// Visit San Jose sometimes drops the presenter when replacing a production
// page. Ticket sellers and newsletters also append billing to the show name.
// Only strip these suffixes for the sources that use them.
export const THEATER_BILLING = new Map([
  ["San Jose Theaters", / – (?:New Ballet & )?Symphony San Jose$/],
  ["Ticketmaster", / \(Touring\)$/],
  ["City Newsletter", / at Broadway San Jose$/],
]);

export function theaterName(venue) {
  return venue === "San Jose Center for the Performing Arts" ? "Center for the Performing Arts" : venue;
}

// The arena used only the promotion as the title for these three games.
// Its URL for the Oilers game even says "kings". Keep the published slugs.
// https://www.nhl.com/sharks/news/sharks-announce-2026-27-regular-season-schedule
const SHARKS_PROMOTIONS = new Map([
  ["2026-10-01/Home Opener", "Panthers"],
  ["2026-10-03/Opening Weekend", "Kings"],
  ["2026-10-10/Sharks x PWHL San Jose", "Oilers"],
]);

// Ticketmaster gives the visiting team's full name. The league uses its
// nickname, and the arena can append a promotion after an em dash.
export function sharksOpponent(event) {
  if (event.city !== "san-jose" || event.category !== "sports") return null;
  if (event.source === "Ticketmaster" && event.venue === "SAP Center at San Jose") {
    return /^San Jose Sharks vs\. (.+)$/.exec(event.title)?.[1];
  }
  if ((event.source === "NHL" || event.source === "SAP Center") && event.venue === "SAP Center") {
    if (event.source === "SAP Center") {
      const promotion = SHARKS_PROMOTIONS.get(event.date + "/" + event.title);
      if (promotion) return promotion;
    }
    return /^Sharks vs\.? (.+?)(?: — .+)?$/.exec(event.title)?.[1];
  }
  return null;
}

export function sameSharksOpponent(a, b) {
  const opponent = sharksOpponent(a);
  const other = sharksOpponent(b);
  if (!opponent || !other) return false;
  if (opponent === other) return true;
  if (a.source === "Ticketmaster" && b.source !== "Ticketmaster") return opponent.endsWith(" " + other);
  if (b.source === "Ticketmaster" && a.source !== "Ticketmaster") return other.endsWith(" " + opponent);
  return false;
}
