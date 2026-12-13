// Tests for audienceAge classifier — pinned to lock in the cycle-174 fix
// where /\b21\s*\+\b/ silently matched nothing because \b after a non-word
// "+" only fires when followed by a word char (and real "21+" copy is
// followed by space/punct/EOL). Pattern lost its trailing \b in the fix.

import { test } from "node:test";
import assert from "node:assert/strict";

import { audienceLabelsInviteKids, classifyAudienceAge } from "./audienceAge.mjs";

const ev = (title, description = "") => ({ title, description });

test("adult-and-teen programs are not kids' events; youth and family labels are", () => {
  // Live SJPL label sets, November 17, 2026.
  for (const labels of [
    ["Adults, ages 18+", "Teens, ages 12-18"],
    ["Adults", "Seniors", "Teens (14-18)"],
    ["Adults", "Older Adults", "Teens"],
    ["Adults"],
  ]) assert.equal(audienceLabelsInviteKids(labels), false, labels.join(" / "));
  for (const labels of [
    ["Teens, ages 12-18"],
    ["Kids: Grades K-8"],
    ["Young Children, ages 0-5"],
    ["Adults", "Kids (6-11)", "Seniors", "Teens (14-18)"],
    ["Kids: Family Events"],
    ["Babies (under 2)", "Toddlers (18 mos. to 3 yrs)"],
    ["Kids, ages 5-10", "Pre-Teens, ages 10-12"],
    [{ name: "Tweens (11-13)" }],
  ]) assert.equal(audienceLabelsInviteKids(labels), true, JSON.stringify(labels));
  assert.equal(audienceLabelsInviteKids([]), null);
  assert.equal(audienceLabelsInviteKids(undefined), null);
});

test("a volunteer chaperone rule does not restrict the event to children", () => {
  const supervision = "Chaperones are required for those age 15 and younger.";
  assert.equal(classifyAudienceAge(ev("Volunteer in the Heritage Rose Garden!", supervision)), "all");
  assert.equal(classifyAudienceAge(ev("Kids Art Club", supervision)), "kids");
  assert.equal(classifyAudienceAge(ev("Youth gardening", `Ages 8-12. ${supervision}`)), "kids");
  assert.equal(classifyAudienceAge({ ...ev("Garden workday", supervision), sourceAudiences: ["Children"] }), "kids");
});

test("a ticket requirement for every guest does not set an age limit", () => {
  const tickets = "Every guest needs a ticket, including children ages 3 and under.";
  assert.equal(classifyAudienceAge(ev("Fantasy of Lights Walk-Thru", tickets)), "all");
  assert.equal(classifyAudienceAge(ev("Community Art", `Ages 6–12. ${tickets}`)), "kids");
  assert.equal(classifyAudienceAge(ev("Holiday Gala (21+)", tickets)), "adult");
});

test("library audience labels survive sparse or misleading descriptions", () => {
  assert.equal(classifyAudienceAge({ title: "STEM: Balloon Car Derby", sourceAudiences: ["Kids, ages 5-10"] }), "kids");
  assert.equal(classifyAudienceAge({ title: "Narcan Training at the Library", description: "Families across the country…", sourceAudiences: ["Adults"] }), "adult");
  assert.equal(classifyAudienceAge({ title: "A library program", sourceAudiences: ["Children", "Adults"] }), "all");
  assert.equal(classifyAudienceAge({ title: "A library program", sourceAudiences: ["All Ages"] }), "all");
  assert.equal(classifyAudienceAge({ title: "A library program", sourceAudiences: ["Ages 5–10"] }), "kids");
  assert.equal(classifyAudienceAge({ title: "A library program", sourceAudiences: ["Unknown label"] }), "all");
});

test("county library programs for young children keep their age group under the family tag", () => {
  const family = "Kids: Family Events";
  const program = (title, description, ...labels) => classifyAudienceAge({
    title, description, source: "Santa Clara County Library", sourceAudiences: [family, ...labels],
  });
  // Check both the library's descriptions at ingestion and the reviewed display text.
  for (const [title, label, descriptions] of [
    ["Toddler Storytime", "Kids: Toddlers", ["Stories for early walkers, 1s, and 2s."]],
    ["Preschool Storytime", "Kids: Preschoolers", ["For children 3-5 and their caregivers."]],
    ["Baby Sign and Sing", "Kids: Babies", [
      "This program is for infants and prewalking babies only, ages 0-12 months.",
      "This program is for infants and prewalking babies ages 0–12 months only.",
    ]],
    ["Merry Pixie Pages", "Kids: Preschoolers", [
      "Perfect for children 0-5 and their families.",
      "Children ages 0 to 5 and their families can enjoy stories.",
    ]],
    ["Noon Year's Eve!", "Kids: Toddlers", [
      "This family program is designed for those with kids ages 2-8.",
      "This free program is designed for families with children ages 2–8.",
    ]],
  ]) {
    for (const description of descriptions) {
      assert.equal(program(title, description, label), "kids", title);
      assert.equal(program(title, description, label, "Adults"), "all", title);
      assert.equal(program(title, description, label, "All Ages"), "all", title);
    }
  }
  assert.equal(program("Toddler Storytime", "All ages are welcome.", "Kids: Toddlers"), "all");
  assert.equal(program("Winter Holiday Movie: Home Alone", "Families are invited."), "all");
  assert.equal(program("Winter Magic", "Crafts for kids ages 2-8. All ages welcome.", "Kids: Toddlers"), "all");
  assert.equal(program("Family Day", "Free tickets for children ages 0–5 and their families.", "Kids: Babies"), "all");
});

test("21+ trailing-context variants all classify as adult", () => {
  // These all need to fire — they're what real Ticketmaster blurbs look like.
  // The pre-fix regex required a word char after "+", which made all of
  // these miss and tag as "all".
  assert.equal(
    classifyAudienceAge(ev("The Emo Night Tour", "Coming to The Ritz! *21+..... Doors 8pm.")),
    "adult",
  );
  assert.equal(
    classifyAudienceAge(ev("Reggaeton Fiesta", "🍑 21+ Dame Ms Gasolina")),
    "adult",
  );
  assert.equal(classifyAudienceAge(ev("Late Night Comedy", "21+ event tonight.")), "adult");
  assert.equal(classifyAudienceAge(ev("Whiskey Pour", "18+ only, ID required.")), "adult");
});

test("21 and over / adults only still classify as adult", () => {
  assert.equal(classifyAudienceAge(ev("Wine Walk", "21 and over.")), "adult");
  assert.equal(classifyAudienceAge(ev("Speakeasy Night", "Adults only.")), "adult");
});

test("written adult age gates retain the same restriction as 18+ and 21+", () => {
  // The October 28 PCLG newsletter says 21+; its extracted description
  // spells that out as "Ages 21 and up." Both describe the same age gate.
  for (const restriction of ["Ages 21 and up.", "Ages 21 and older.", "18 or older.", "18 & up."]) {
    assert.equal(classifyAudienceAge(ev("Theology on Tap", restriction)), "adult", restriction);
  }
  assert.equal(classifyAudienceAge(ev("Community discussion", "Ages 13 and up.")), "all");
  assert.equal(classifyAudienceAge(ev("Community discussion", "Ages 18 and under.")), "all");
});

test("hyphenated adult-only restrictions exclude an event from family plans", () => {
  for (const restriction of ["adult-only", "adults-only", "adults‐only", "adults‑only"]) {
    assert.equal(classifyAudienceAge(ev("Art After Dark", `An ${restriction} arts and crafts evening.`)), "adult", restriction);
  }
  assert.equal(classifyAudienceAge(ev("Community Art", "Adults and children welcome.")), "all");
  assert.equal(classifyAudienceAge(ev("Community Art", "Please use paint with adult supervision only.")), "all");
});

test("kids signals still win on kids-only events", () => {
  assert.equal(classifyAudienceAge(ev("Toddler Story Time", "Ages 2-4.")), "kids");
  assert.equal(classifyAudienceAge(ev("Kindergarten Craft Hour", "")), "kids");
});

test("ambiguous / default cases stay 'all'", () => {
  assert.equal(classifyAudienceAge(ev("Saturday at the Park", "Family friendly afternoon.")), "all");
  assert.equal(classifyAudienceAge(ev("Live Music at the Brewery", "Beer garden open, food trucks.")), "all");
});

test("childcare-for-ages phrase does not classify the parent event as kids", () => {
  // "Community Equity Assessment Forum" leaked into kids plans because the
  // description mentioned "childcare available for ages 4+" — the forum is
  // for adults, the childcare is a service for their kids. Strip the phrase.
  assert.equal(
    classifyAudienceAge(
      ev("Community Equity Assessment Forum", "Share feedback on city programs. Light refreshments provided; childcare available for ages 4+."),
    ),
    "all",
  );
  assert.equal(
    classifyAudienceAge(ev("Town Hall", "Childcare provided for ages 3+ during the meeting.")),
    "all",
  );
  // Real kids event still classifies as kids
  assert.equal(
    classifyAudienceAge(ev("Storytime", "Ages 4+ welcome to listen and read along.")),
    "kids",
  );
});

test("an explicit adult minimum in the title controls the audience", () => {
  assert.equal(classifyAudienceAge(ev("Holiday Gala (Ages 55+)")), "adult");
  assert.equal(classifyAudienceAge(ev("Family History Workshop (Age 50 and up)")), "adult");
  assert.equal(classifyAudienceAge(ev("Art Workshop (Ages 25 or older)", "Learn to make a puppet show.")), "adult");
  assert.equal(classifyAudienceAge(ev("Community Open Mic (Ages 13+)")), "all");
  assert.equal(classifyAudienceAge(ev("Parents Night Out (Ages 3-5)")), "kids");
});

test("senior age phrases do NOT classify as kids", () => {
  // Before the digit-bound fix, /\bages?\s+\d{1,2}\+?\b/ matched "ages 50+",
  // "ages 55+", and "ages 65+" — silently tagging senior programs as kids.
  // Caught real misfires: "Rodent Prevention 101" (ages 55+), "Next Gen
  // Seniors - Google Search Skills" (ages 50+), "Trees and Wellness" (ages 55+).
  assert.equal(
    classifyAudienceAge(ev("Rodent Prevention 101", "Workshop for ages 55+ on rodent prevention.")),
    "all",
  );
  assert.equal(
    classifyAudienceAge(ev("Senior Tech Help", "Free for ages 50+; pre-registration required.")),
    "all",
  );
  assert.equal(
    classifyAudienceAge(ev("Community Forum", "Open to ages 18-65.")),
    "all",
  );
  // Kid ages still classify as kids
  assert.equal(classifyAudienceAge(ev("Kids Yoga", "Ages 5+ welcome.")), "kids");
  assert.equal(classifyAudienceAge(ev("Tween Hangout", "Ages 10-13.")), "kids");
  // "Teen Lounge ages 13 and up" — "ages 13 and up" no longer fires the open
  // pattern (capped at 12), but the new teen-lounge signal catches the title.
  assert.equal(classifyAudienceAge(ev("Teen Lounge", "Ages 13 and up.")), "kids");
});

test("open-ended teen+ phrases stay 'all' when no kid context", () => {
  // "ages 13+" / "ages 13 and up" are semantically open-ended and often
  // describe events where adults are welcome too — capping the open-ended
  // forms at age 12 keeps these out of the kids pool.
  //
  // Real misfire: SCC Library "Open Mic" with "all levels and ages 13+"
  // tagged kids because /\bages?\s+\d+\+?\b/ matched "ages 13+", which
  // filtered the event out of every adult plan.
  assert.equal(
    classifyAudienceAge(
      ev("Open Mic", "Share your musical talents in a safe, inviting community of players of all levels and ages 13+."),
    ),
    "all",
  );
  assert.equal(
    classifyAudienceAge(ev("Community Open Mic", "All skill levels welcome, ages 14 and up.")),
    "all",
  );
  // True teen-only programs still classify via the teen-program signal
  // (lounge/club/hangout/meetup/program), not the age phrase alone.
  assert.equal(classifyAudienceAge(ev("Teen Hangout", "Open to teens.")), "kids");
});

test("'X for Kids' titles classify as kids (end-of-title anchor)", () => {
  // Real misfires: "Knitting Club for Kids", "Origami for School Age Kids",
  // "Zumba Class for Kids", "Voices of Pasifika: Ukulele for Kids" all
  // tagged "all" because the existing KIDS_SIGNALS regex matches "Kids
  // Knitting" / "Kids Club" but not the trailing-audience form. Title-only
  // pattern catches the trailing form without false-positiving on
  // descriptions like "great for kids and adults".
  assert.equal(classifyAudienceAge(ev("Knitting Club for Kids", "")), "kids");
  assert.equal(classifyAudienceAge(ev("Zumba Class for Kids", "")), "kids");
  assert.equal(classifyAudienceAge(ev("Origami for School Age Kids", "")), "kids");
  assert.equal(classifyAudienceAge(ev("Voices of Pasifika: Ukulele for Kids", "")), "kids");
  assert.equal(classifyAudienceAge(ev("Storytime for Toddlers", "")), "kids");
  assert.equal(classifyAudienceAge(ev("Craft Hour for Preschoolers!", "")), "kids");

  // Description-only "for kids" stays "all" — mixed-audience copy shouldn't
  // hard-flip to kids-only.
  assert.equal(
    classifyAudienceAge(ev("Summer Concert Series", "Family event — great for kids and adults alike.")),
    "all",
  );
  // "For Kids in Need" donation/charity title isn't actually a kid program.
  // The trailing-audience anchor requires "kids" at the end (allowing a few
  // closing punctuation chars), so "for Kids in Need" doesn't match.
  assert.equal(
    classifyAudienceAge(ev("Coat Drive for Kids in Need", "Volunteer to sort donations.")),
    "all",
  );
});

test("'ages 12 to 25' young-adult ranges do NOT classify as kids", () => {
  // Real misfire: "allcove x PACL Book Club" "open to young people ages 12
  // to 25" tagged kids because the bare "ages 12" regex matched the lower
  // bound while the upper bound (25) escaped the range pattern.
  //
  // Anti-range lookahead on the bare "ages X" regex now refuses to fire
  // when the age is followed by a range separator (- or "to"), so the
  // young-adult upper bound isn't ignored.
  assert.equal(
    classifyAudienceAge(
      ev("allcove x PACL Book Club", "This program is open to young people ages 12 to 25. Read any Jane Austen novel."),
    ),
    "all",
  );
  assert.equal(
    classifyAudienceAge(ev("Pottery for Beginners", "Open to ages 10 to 30.")),
    "all",
  );
  // Pure kid ranges still classify (upper bound ≤18 — the new range cap)
  assert.equal(
    classifyAudienceAge(ev("Teen Leadership Group", "For teens ages 13 to 18.")),
    "kids",
  );
  // Kid range with hyphen separator
  assert.equal(
    classifyAudienceAge(ev("Story Club", "For kids ages 6-10.")),
    "kids",
  );
});

test("parent education does not turn the children's ages into an attendee restriction", () => {
  const workshop = {
    title: "Raising Well-Balanced Kids", kidFriendly: false,
    description: "Childhood should be full of curiosity, play, and discovery. This interactive workshop helps parents of elementary-aged children understand what truly supports healthy development in the early years.",
  };
  assert.equal(classifyAudienceAge(workshop), "adult");
  assert.equal(classifyAudienceAge({ ...workshop, sourceAudiences: ["Children"] }), "kids");
  assert.equal(classifyAudienceAge({ ...workshop, sourceAudiences: ["All Ages"] }), "all");
  assert.equal(classifyAudienceAge({ ...workshop, kidFriendly: true }), "kids");
  assert.equal(classifyAudienceAge(ev("Elementary Storytime", "Parents of elementary-aged children are welcome to join their children.")), "kids");
  assert.equal(classifyAudienceAge(ev("School Open House", "Parents of elementary-aged children are welcome.")), "kids");
});

test("lectures discussing story time are not themselves children's storytimes", () => {
  const lecture = ev(
    "WGSS Lecture: Drag Story Time as a Site of Resistance, Queer World-Making and Community Building",
    "SJSU Women, Gender & Sexuality Studies Program presents The Carol Mukhopadhyay Feminist Lecture Series Drag Story Time as a Site of Resistance, Queer World-Making and Community Building Danny…",
  );
  assert.equal(classifyAudienceAge(lecture), "all");
  assert.equal(classifyAudienceAge(ev("Research Talk: Storytime as an Educational Practice")), "all");

  // Real programs, explicit ages, structured audiences and adult restrictions
  // retain their own evidence; a lecture word alone never cancels those gates.
  assert.equal(classifyAudienceAge(ev("Drag Story Time", "Join us for stories.")), "kids");
  assert.equal(classifyAudienceAge(ev("Storytime as a Family Tradition", "Read together.")), "kids");
  assert.equal(classifyAudienceAge(ev("Lecture and Storytime for Kids", "Ages 5-8.")), "kids");
  assert.equal(classifyAudienceAge({ ...lecture, description: "For ages 8-12." }), "kids");
  assert.equal(classifyAudienceAge({ ...lecture, sourceAudiences: ["Children"] }), "kids");
  assert.equal(classifyAudienceAge({ ...lecture, sourceAudiences: ["Adults"] }), "adult");
  assert.equal(classifyAudienceAge({ ...lecture, description: "18+ only." }), "adult");
  assert.equal(classifyAudienceAge(lecture), "all"); // repeat calls are stable
});
