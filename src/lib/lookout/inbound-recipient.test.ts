// The Resend webhook is account-wide: Lookout, Ventures support inboxes and
// the agents' QA inbox (qa.stoa.works) post to SBT's intake too. These pin
// the boundary that keeps their mail out of the event pipeline.

import { test } from "node:test";
import assert from "node:assert/strict";

import { isSbtInboundRecipient, recipientAddresses } from "./inbound-recipient.ts";

test("SBT intake addresses are accepted in every Resend shape", () => {
  assert.equal(isSbtInboundRecipient(["events@in.southbaytoday.org"]), true);
  assert.equal(isSbtInboundRecipient("Events <EVENTS@In.SouthBayToday.org>"), true);
  assert.equal(isSbtInboundRecipient("a@example.com, tips@in.southbaytoday.org"), true);
  // A forwarded newsletter keeps its original To; the envelope names SBT.
  assert.equal(isSbtInboundRecipient(["stephen@stanwood.dev"], [], [], ["events@in.southbaytoday.org"]), true);
});

test("other projects on the shared Resend account are ignored", () => {
  assert.equal(isSbtInboundRecipient(["bids@lookout.stoa.works"]), false);
  assert.equal(isSbtInboundRecipient(["help@proofinglantern.com"]), false);
  assert.equal(isSbtInboundRecipient(["proofing-lantern-20261202-ab12@qa.stoa.works"]), false);
  assert.equal(isSbtInboundRecipient(["hello@southbaytoday.org"]), false);
});

test("lookalike domains and junk fail closed", () => {
  assert.equal(isSbtInboundRecipient(["x@evil-in.southbaytoday.org"]), false);
  assert.equal(isSbtInboundRecipient(["x@in.southbaytoday.org.example.com"]), false);
  assert.equal(isSbtInboundRecipient(undefined, null, 42, {}, ""), false);
  assert.equal(isSbtInboundRecipient(), false);
});

test("recipientAddresses lowercases and strips display names", () => {
  assert.deepEqual(recipientAddresses(['"Events" <Events@In.SouthBayToday.org>; b@x.com']), [
    "events@in.southbaytoday.org",
    "b@x.com",
  ]);
});
