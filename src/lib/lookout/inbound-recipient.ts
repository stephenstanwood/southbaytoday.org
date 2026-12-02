/**
 * Recipient boundary for South Bay Today's slice of the shared Resend
 * receiving inbox.
 *
 * Resend `email.received` webhooks are account-wide: the same account also
 * receives Lookout bid mail (lookout.stoa.works), every Ventures product's
 * support inbox and the agents' QA inbox (qa.stoa.works). Only mail received
 * for `in.southbaytoday.org` may enter the event pipeline; everything else is
 * acknowledged and ignored before any body fetch, tracker update, Stoa
 * forward or extractor call.
 */

export const SBT_INBOUND_DOMAIN = "in.southbaytoday.org";

/**
 * Bare, lowercased mailboxes from Resend's recipient shapes: a string, an
 * array of strings, display-name forms (`"Events" <events@x>`) and comma- or
 * semicolon-separated lists. Anything unrecognizable is skipped.
 */
export function recipientAddresses(...values: unknown[]): string[] {
  const out: string[] = [];
  for (const value of values) {
    const items = Array.isArray(value) ? value : [value];
    for (const raw of items) {
      if (typeof raw !== "string") continue;
      for (const part of raw.split(/[,;]/)) {
        const angle = part.match(/<\s*([^<>]+)\s*>\s*$/);
        const mailbox = (angle?.[1] ?? part).trim().replace(/^["']|["']$/g, "").toLowerCase();
        if (/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+$/.test(mailbox)) out.push(mailbox);
      }
    }
  }
  return out;
}

/**
 * True when any recipient belongs to the exact SBT receiving domain. Matching
 * is exact, so other subdomains and suffix lookalikes
 * (`x@evil-in.southbaytoday.org.example`) fail closed.
 */
export function isSbtInboundRecipient(...values: unknown[]): boolean {
  return recipientAddresses(...values).some((address) => address.split("@")[1] === SBT_INBOUND_DOMAIN);
}
