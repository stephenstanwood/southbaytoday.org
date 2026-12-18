// Children's Discovery Museum of San Jose. The weekly calendar lists programs
// even during closures. Only use dated exceptions from the posted holiday hours.
// https://www.cdm.org/hours-pricing/ and https://www.cdm.org/calendar/
export const CDM_CLOSURES = new Map([
  ["2026-11-26", "Thanksgiving on November 26"],
  ["2026-12-25", "Christmas on December 25"],
]);

// The rink runs during museum hours. Keep its original run and move only
// the visiting date when the museum closes for Christmas.
export function cdmRinkSchedule(event, date) {
  if (event.url !== "https://www.cdm.org/event/iceless-skating-rink/2026-11-21/"
      || !event.endDate || date < event.startDate || date > event.endDate
      || date < "2026-12-18" || date > "2027-01-03") return null;

  const note = date <= "2026-12-25" ? "The museum is closed December 25." : null;
  if (CDM_CLOSURES.has(date)) {
    return {
      hours: {}, note,
      nextVisit: event.endDate >= "2026-12-26" ? { date: "2026-12-26", displayDate: "Sat, Dec 26" } : null,
    };
  }
  if (date < "2026-12-21") return { note };
  // Holiday hours include both Mondays and a shorter Christmas Eve.
  const weekday = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][new Date(date + "T12:00:00Z").getUTCDay()];
  return { note, hours: { [weekday]: date === "2026-12-24" ? "9:30 AM-1:00 PM" : "9:30 AM-4:30 PM" } };
}
