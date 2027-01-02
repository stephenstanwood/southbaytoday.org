// Library attendance instructions often appear after the opening paragraph.
// Preserve them before display-copy shortening or blurb generation, and keep
// the source's audience labels separate from guesses based on the prose.
import { isSjplBookingInstruction } from "../../src/lib/south-bay/eventSourceFacts.mjs";
import { stripHtml } from "./event-html.mjs";
import { addIsoDays, displayDate, displayTime, isoDate, parseDatePT } from "./dates.mjs";

/** Use the district's current contact details for help with its accessibility form. */
export function correctSccLibraryAccessibilityContact(event) {
  if (event.source !== "Santa Clara County Library" || typeof event.description !== "string") return event;
  // The accessibility page supplies the district-wide contact. Preserve any
  // branch number in the copied instructions and contacts elsewhere in the event.
  // https://sccld.org/accessibility/
  const description = event.description.replace(
    /sccld\.org\/accessibility\b[^.!?]*\.\s+If you need assistance with the form, speak with a staff member at your local library, call \(408\) \d{3}-\d{4}(?: ?7(?=,? or email us at\b))?\b(?:,? or email us at\s*ask@(?:sccl\.org|\s+lib\.sccgov\.org)\b)?/gi,
    (contact) => contact
      .replace(/\(408\) 540-394(?:5|7 ?7)\b/g, "(408) 540-3947")
      .replace(/\bat\s*ask@(?:sccl\.org|\s+lib\.sccgov\.org)\b/i, "at ask@lib.sccgov.org"),
  );
  return description === event.description ? event : { ...event, description };
}

function registrationWindowFromData(data) {
  const status = String(data?.event?.status || "").toUpperCase();
  if (!["ACTIVE", "UPCOMING", "ENDED"].includes(status)) return null;
  return { status, closesBy: parseDatePT(data.event.window_end) };
}

// The same resolved window that the library uses for its event listing.
export async function fetchRegistrationWindow(
  { libraryId, eventId },
  { fetchImpl = fetch, timeoutMs = 10_000, log = console.warn, sjplWindowSnapshots } = {},
) {
  // SJPL refused all window checks (HTTP 403 across three refreshes on
  // Dec 12–13). Even a custom fetch can make live requests. Only replay
  // captured data for SJPL. The public gateway is separate.
  if (libraryId === "sjpl") return registrationWindowFromData(sjplWindowSnapshots?.[eventId]);
  try {
    const response = await fetchImpl(
      `https://${libraryId}.bibliocommons.com/events/events/${eventId}/registration_windows?client_scope=events`,
      { headers: { accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs) },
    );
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return registrationWindowFromData(await response.json());
  } catch (error) {
    log(`registration re-check: ${libraryId}/${eventId} windows fetch failed (${error?.message || error}) — keeping feed state`);
    return null;
  }
}

export async function fetchRegistrationWindowStatus(ref, options) {
  return (await fetchRegistrationWindow(ref, options))?.status ?? null;
}

// BiblioCommons date-only ranges include their final calendar day. A display
// that opened at midnight must stay listed after that instant, through its
// published end, without turning midnight into visiting hours. Timed classes
// and overnight events keep their ordinary start-time cutoff.
export function biblioEventOccurrence(event, now = new Date()) {
  const startValue = event.start || event.definition?.start;
  const endValue = event.end || event.definition?.end;
  const start = parseDatePT(startValue);
  const end = parseDatePT(endValue);
  if (!start) return null;

  const startDate = isoDate(start);
  const endDate = isoDate(end);
  const today = isoDate(now);
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(startValue || "")
    && /^\d{4}-\d{2}-\d{2}$/.test(endValue || "");
  // Compare local calendar days, rather than 24-hour durations, across DST.
  const ongoing = endDate > startDate && displayTime(start) === displayTime(end);
  if (start < now && !ongoing) return null;
  if (ongoing && (dateOnly ? endDate < today : end <= now)) return null;

  const visibleStart = ongoing && startDate < today ? parseDatePT(today) : start;
  return {
    start,
    end,
    fields: {
      date: isoDate(visibleStart),
      displayDate: displayDate(visibleStart),
      time: ongoing ? null : displayTime(start),
      endTime: ongoing ? null : end && end.getTime() !== start.getTime() ? displayTime(end) : null,
      ...(ongoing ? { ongoing: true, startDate, endDate } : {}),
    },
  };
}

const text = (html) => stripHtml(String(html || "").replace(/<!--[^]*?-->/g, ""));

// BiblioCommons stores subjects as page-local references. Use the library's
// labels to resolve ambiguous copy, without publishing internal type IDs or
// overriding a class that combines a craft with STEM or language instruction.
export function libraryEventCategory(event, entities, inferred) {
  const definition = event.definition || event;
  const types = (definition.typeIds || []).map(id => entities.eventTypes?.[id]?.name);
  if (!types.length || types.some(type => !type)) return inferred;

  const only = types.length === 1 ? types[0] : null;
  const title = (event.title || definition.title || "").trim();
  // The library lists Hour of AI under Coding even when the exercise is music.
  // https://sjpl.bibliocommons.com/v2/events/6b1b0d31bc2a2300335658c9
  if (types.includes("Coding") && /^Hour of AI\b/i.test(title)) return "education";
  // King Library lists this hands-on FlipaClip class under Coding.
  // https://sjpl.bibliocommons.com/v2/events/6b340d4e4f94b82ff055ad93
  if (only === "Coding" && event.id === "6b340d4e4f94b82ff055ad93") return "education";
  // The holiday tag describes the occasion for the Mt. Pleasant craft.
  // https://sjpl.bibliocommons.com/v2/events/6b2c1b257825e56fabbf418c
  if (/^Happy New Year Hat & Noisemaker Craft!$/i.test(title) && types.includes("Crafts & Hobbies")
      && types.every(type => type === "Crafts & Hobbies" || type === "New Year's")) return "arts";
  // The library lists the quilt-pattern workshop under Crafts, Maker, & DIY.
  // https://sccl.bibliocommons.com/v2/events/6b2c108489c5d52f83627d9b
  if (only === "Crafts, Maker, & DIY" && /^Create CU\s*(?:--|[–—:])\s*Pattern Play\b/i.test(title)) return "arts";
  // Dancing and a list of women artists are incidental to the sing-alongs.
  // https://sjpl.bibliocommons.com/events/6ac8104aa85a2c00337e2786
  // https://paloalto.bibliocommons.com/events/6b233f81d1d542002cce659c
  if (((only === "Music & Dance" && /^Music and Movement for Adults \(Karaoke\)$/i.test(title))
      || (only === "Celebrations" && /^Karaoke Night$/i.test(title)))
      && /\bsing (?:your favorite|any) song\b/i.test(text(event.description || definition.description))) return "music";
  // Seven Trees lists a family celebration with games, photos and crafts.
  // https://sjpl.bibliocommons.com/events/6b04a30b6d7b4d002c68600c
  if (title === "Holiday Program Celebration" && types.includes("Celebrations & Festivities")
      && types.every(t => t === "Celebrations & Festivities" || t === "Winter Holidays")
      && /\ball ages are welcome\b.*\bgames\b/i.test(text(event.description || definition.description))) return "family";
  // Evergreen's crafts table is one stop at a family party with Santa.
  // https://sjpl.bibliocommons.com/events/6b076b3b0eac0c00dc335a67
  if (title === "Winter Holiday Celebration" && types.includes("Celebrations & Festivities")
      && types.every(t => ["Christmas", "Celebrations & Festivities", "Crafts & Hobbies", "Winter Holidays"].includes(t))) {
    const description = text(event.description || definition.description);
    if (/\bSanta visit\b/i.test(description) && /\bbook giveaways\b/i.test(description)) return "family";
  }
  // Mt. Pleasant's social program includes art alongside games and crafts.
  if (only === "Community Resources & Support Groups" && /^Adaptive Activities\b/i.test(title)) return "community";
  // Edenvale describes First Wednesday as a social gathering for adults.
  // https://sjpl.bibliocommons.com/v2/events/6a1770ca703c3363002a7319
  if (only === "Community Resources & Support Groups" && title === "First Wednesday"
      && /\bsenior community\b.*\ball adults are welcome\b/i.test(text(event.description || definition.description))) return "community";
  // Children read to animals at the shelter during this SJPL storytime.
  if (only === "Storytime" && /^Rescue Readers\b/i.test(title)) return "family";
  // The library subjects distinguish games from instruction for children
  // and caregivers. Keep the audience labels independent of the activity.
  // https://sjpl.bibliocommons.com/events/69cad03abf48d63c596d415e
  if (only === "Games & Family Entertainment" && /^Family Fun Night: Bingo & Prizes$/i.test(title)) return "family";
  // https://sjpl.bibliocommons.com/events/6ae52e689dbc2b002c924404
  if (only === "Games & Family Entertainment" && /^Wee Play Dates: Wee Build$/i.test(title)) return "family";
  // https://sjpl.bibliocommons.com/events/6aa44419f9ed2e00384fe246
  if (only === "Learn a Language" && /^Sanskrit for Beginners$/i.test(title)) return "education";
  // https://sccl.bibliocommons.com/events/6ae39b4a96ec3a003adde88d
  if (types.includes("Self-Improvement & Parenting") && /^Growing Readers: Early Learning at Home$/i.test(title)
      && /\bworkshop\b/i.test(text(event.description || definition.description))) return "education";

  // A children's audience can hide the subject. Require the activity and
  // library tags to agree. Open LEGO play, for example, can carry either
  // a craft tag or a STEM tag.
  if (inferred === "family") {
    // West Valley Library classifies this practice exam as academic support.
    // https://sjpl.bibliocommons.com/v2/events/6b219c426c2ff6003a1544d8
    if (only === "Academic Support & Homework Help" && /^Mock AMC 8 Math Challenge$/i.test(title)) return "education";
    // King Library's teen craft studio mentions the Children's Room elevator in its access directions.
    // https://sjpl.bibliocommons.com/v2/events/6927797a0886c5530056c25d
    if (title === "TeenHQ MakerSpace Studio" && types.includes("Crafts & Hobbies")
        && types.every(type => ["Crafts & Hobbies", "STEAM", "TeenHQ"].includes(type))
        && /\bsewing (?:& serger )?machines\b.*\bcraft supplies\b/i.test(text(event.description || definition.description))) return "arts";
    // These programs mention children in the attendance rules.
    // https://sccl.bibliocommons.com/events/697025281e64afd01e559e3b
    // https://sccl.bibliocommons.com/events/6934d94204caba2f00d3a3de
    if (only === "Crafts, Maker, & DIY" && /^(?:Sunday CrafterNoon|Mend with Friends)$/i.test(title)) return "arts";
    // https://sjpl.bibliocommons.com/events/6b18ba9d14ad16002cb97bb6
    // https://sjpl.bibliocommons.com/events/6a405cd36db61d2800988012
    if (only === "Crafts & Hobbies" && /^(?:Thread & Tea Society|Crochet Together)$/i.test(title)) return "arts";
    // East San José relisted the same needlework meetup with commas instead of slashes.
    // https://sjpl.bibliocommons.com/events/6a655635f494c55649eb2df0
    if (only === "Crafts & Hobbies"
        && title.replace(/\s*\/\s*|,\s+(?:and\s+)?/g, "/") === "Knitting/Crocheting/Tatting/Bobbin Lace Club") return "community";

    // https://sjpl.bibliocommons.com/events/695476bebbe7a1f3ba645415
    // https://sjpl.bibliocommons.com/events/690e9a3d9b8793410094b850
    // https://sjpl.bibliocommons.com/events/6aff9a63c58b38184c07e966
    if (types.includes("Crafts & Hobbies")
        && types.every(t => ["Crafts & Hobbies", "Celebrations & Festivities", "Winter Holidays"].includes(t))
        && /^(?:Art Club|Friday Fun: Polar Bear Craft|Drop-In Button Making)$/i.test(title)) return "arts";
    // https://sjpl.bibliocommons.com/events/6a83713669166f088b92df80
    if (/^Origami for Kids$/i.test(title) && types.includes("Crafts & Hobbies")
        && types.every(t => t === "Crafts & Hobbies" || t === "Self-Directed Activities")) return "arts";
    // https://sccl.bibliocommons.com/events/6afe84d904009d003389999a
    // https://sccl.bibliocommons.com/events/6b1219a212cb5700450a60ce
    // https://sccl.bibliocommons.com/events/6af901914653e9002c38364f
    // https://sccl.bibliocommons.com/events/6b04c6278b254c003adb8181
    // https://sccl.bibliocommons.com/events/6b259d615730ef40f297ff0d
    // https://sccl.bibliocommons.com/events/6b259d956c2ff6003a160d68
    if (types.includes("Crafts, Maker, & DIY") && types.every(t => t === "Crafts, Maker, & DIY" || t === "Arts & Culture")
        && /^(?:(?:Winter )?Origami for School[- ]Age Kids|Art Therapy for Tweens|Paint by Stickers for Ages \d+\s*[-–]\s*\d+|Holiday Crafts for Grades K[-–]\d+|Festive Winter Craft)$/i.test(title)) return "arts";

    // https://sjpl.bibliocommons.com/events/6aa44585101eb7003f2f539b
    // https://sjpl.bibliocommons.com/events/6b04d4513d53232988767801
    if (types.includes("Coding") && types.every(t => t === "Coding" || t === "STEAM")
        && /\b(?:robotics|dash bots)\b/i.test(title)) return "education";
    // Woodland's relisted chromatography workshop has both craft and STEM tags.
    // https://sccl.bibliocommons.com/events/6b231bf53c44772f5f56b9ca
    // https://sccl.bibliocommons.com/v2/events/6b2827f2821b6e002c13c139
    const colorChemistryCraft = title === "Secret Rainbows: Color Chemistry for Kids"
      && types.includes("Crafts, Maker, & DIY")
      && types.every(type => type === "Crafts, Maker, & DIY" || type === "STEM, Technology, & Science");
    if ((only === "STEM, Technology, & Science" || colorChemistryCraft)
        && /\bchemistry\b/i.test(title)
        && /\bpaper chromatography\b/i.test(text(event.description || definition.description))) return "education";
    // https://paloalto.bibliocommons.com/events/6ae3c3ad9b955d531f7ba1df
    if (only === "Health & Science" && /\bnight sky\b/i.test(title)
        && /\btelescope demonstration\b/i.test(text(event.description || definition.description))) return "education";
  }

  if (inferred !== "community" && inferred !== "education") return inferred;
  // Biblioteca Latinoamericana lists this reading meetup under both book
  // clubs and literature. Its holiday tags don't make it a class.
  // https://sjpl.bibliocommons.com/v2/events/6af623dc9bd80b0045190518
  if (/^Queer Caf[eé] - Holiday Edition$/i.test(title) && types.includes("Book Clubs & Author Visits")
      && types.includes("Poetry & Literature") && types.every(t => [
        "Book Clubs & Author Visits", "Poetry & Literature", "Christmas", "Self-Directed Activities", "Winter Holidays",
      ].includes(t))) return "arts";
  // Finals study rooms appear under Workshops, Jobs & Career and even
  // Subject Varies. Require both a study session and an exam reference.
  // https://paloalto.bibliocommons.com/v2/events/6afcaa4c22b92c0041aa7692
  // https://sccl.bibliocommons.com/v2/events/6aee65f55ea4c386b3ece162
  if (/\bteen (?:finals )?study (?:space|hall)[!.]?$/i.test(title)
      && /\b(?:finals|exams)\b/i.test(title + " " + text(event.description || definition.description))) return "education";
  // Calabazas and Almaden offer study space under academic support. The
  // Milpitas and Vineland clubs mention learning while describing meetups.
  if (only === "Academic Support & Homework Help" && /\bstudy hall$/i.test(title)) return "education";
  if (only === "Entertainment & Recreation" && /^Teen Rubik['’]s Cube Club$/i.test(title)) return "community";
  if (only === "Crafts & Hobbies" && /^Knit & Crochet Club$/i.test(title)) return "community";
  // Saratoga's drop-in group shares projects. The only workshops mentioned
  // are past ones that supplied patterns for participants to borrow.
  if (only === "Crafts, Maker, & DIY" && /^Knit & Crochet Circle @ Saratoga Library$/i.test(title)) {
    const description = text(event.description || definition.description);
    if (/\bbring your (?:own )?projects and yarn\b/i.test(description)
        && /\bpatterns from past workshops\b/i.test(description)) return "community";
  }
  // Cupertino files its holiday film screening under Entertainment & Recreation.
  if (only === "Entertainment & Recreation" && /^(?:Winter )?Holiday Movie:\s*\S/i.test(title)) return "arts";
  if (only === "Arts & Crafts" || only === "Writing & Poetry") return "arts";
  // https://sccl.bibliocommons.com/events/6afc84ef4896360041d208ee
  if (only === "Arts & Culture" && /^Poetry Workshop$/i.test(title)) return "arts";
  if (types.includes("Crafts, Maker, & DIY") && types.every(t => t === "Crafts, Maker, & DIY" || t === "Arts & Culture")
      && /^(?:Crafter Dark:|Watercolor Workshop\b)/i.test(title)) return "arts";
  // SJPL adds holiday tags to these workshops. Keep mixed STEAM sessions separate.
  // https://sjpl.bibliocommons.com/events/693c7e827ed7c62f00aa31b5
  // https://sjpl.bibliocommons.com/events/6b062fec614b8b0045fa1356
  // https://sjpl.bibliocommons.com/events/6b11b538ae0a8e0110bf9dfa
  // https://sjpl.bibliocommons.com/events/6a937d1e6383850d1b24a1dc
  if (types.includes("Crafts & Hobbies")
      && types.every(t => ["Crafts & Hobbies", "Christmas", "Winter Holidays", "Celebrations & Festivities"].includes(t))
      && /^(?:Saturday Crafternoons: Holiday Crafts|Sunday Crafternoon: Ornament Decorating|Adult Craft Club: Christmas Magnets|DIY Prize Ribbons)$/i.test(title)) return "arts";
  // SJPL also uses Crafts & Hobbies for chess, bingo and social clubs.
  // https://sjpl.bibliocommons.com/events/69b97e62c94c122f19be4a5a
  // https://sjpl.bibliocommons.com/events/6a0f9afe8ea300e26317a929
  // Tully lists the terrarium workshop as a craft.
  // https://sjpl.bibliocommons.com/v2/events/6a63cc98f4e5db3d00c40d4f
  if (only === "Crafts & Hobbies"
      && /^(?:Adult Craftivities|Adult Craft: Air Plant Terrarium|Journaling Jam \(with Tea & Snacks\))$/i.test(title)) return "arts";
  if (types.includes("Crafts & Hobbies") && types.every(t => t === "Crafts & Hobbies" || t === "Health & Wellness")
      && /^(?:Teen Craft & Connect|Calabazas Adult Activities: Crafts)$/i.test(title)) return "arts";
  if (types.includes("Crafts & Hobbies") && types.every(t => t === "Crafts & Hobbies" || t === "Winter Holidays")) {
    // https://sjpl.bibliocommons.com/events/6a8735ee46e4c80031cbd16e
    if (/^Green Gift Wrapping Party$/i.test(title)) return "arts";
    if (/^(?:Friendship Bracelets|Mini Canvas Painting for Teens|Jewelry Making for Adults|Friday Fun: Winter Hanging Decorative Bells)$/i.test(title)) return "arts";
    if (/^(?:Christmas Button Making|Coloring for Adults|Teen Voiceover Challenge:)/i.test(title)) return "arts";
    // SJPL supplies the branch suffix and Berryessa's "Craftenoon" spelling before title cleanup.
    if (/^(?:Winter Crafts|Teens Reach Crafternoon: Ornament Decorating)$/i.test(title)
        || /^Friday Crafternoons(?: at Joyce Ellington Branch Library)?$/i.test(title)
        || /^Friday Crafter?noon: Winter Holidays? Ornaments$/i.test(title)) return "arts";
  }
  return inferred;
}

const FIRST_ARRIVAL_ADMISSION = /^(?:The )?first [1-9]\d* participants to arrive will be admitted\.$/i;

export function libraryEventDetails(event, entities = {}) {
  const definition = event.definition || event;
  const labels = [
    ...(event.audiences || []),
    ...(definition.audienceIds || []).map((id) => entities.eventAudiences?.[id]),
  ];
  const sourceAudiences = [...new Set(labels.map((label) =>
    text(typeof label === "string" ? label : label?.name)).filter(Boolean))];
  const html = event.description || definition.description || event.shortdesc || "";
  const instructions = definition.registrationInfo?.instructions || "";
  const paragraphs = `${html}\n${instructions}`
    .split(/<\/(?:p|li|div)>|<br\s*\/?>|\n/gi)
    .map(text);
  // Dedupe at the sentence, not the paragraph: SJPL's After-School STEaM page
  // carries "Free, with limited capacity. Tickets will be distributed starting
  // 60 minutes before the program." once as the series note and again inside
  // the week's own paragraph with an extra age line, so a paragraph-level Set
  // printed the ticket sentence twice in the 2026-09-15 issue.
  const attendanceParagraphs = paragraphs
    .filter((paragraph) => {
      // A board-game name and a lesson on booking museum passes do not
      // establish admission instructions for the library event itself.
      // Mask only those phrases so actual ticket rules in the same paragraph
      // still qualify, and preserve the original paragraph when they do.
      const attendanceText = paragraph
        .replace(/\bTicket\s+to\s+Ride\b/gi, "")
        .replace(/\b(?:Using\s+)?Discover\s*(?:&|and)\s*Go\s+to\s+reserve\s+(?:(?:free|reduced)(?:\s+or\s+(?:free|reduced))?\s+)?tickets\s+to\s+(?:local\s+)?museums(?:\s+and\s+attractions)?/gi, "");
      // SJPL's Mandarin story sessions publish their capacity and ticket
      // pickup condition in Chinese. Preserve that original paragraph too.
      return /\b(?:tickets?|first[-\s]come|space is limited|limited (?:space|seating))\b|\b(?:registration|enrollment)\s+(?:is\s+)?(?:now\s+)?closed\b|\bthis\s+(?:event|class|session|program)\s+is\s+(?:now\s+)?full\b|\b(?:by\s+)?appointments?\s+only\b|\b(?:one|1)\s+appointment\s+per\s+(?:week|month)\s+per\s+person\b|\bpor\s+cita\s+(?:únicamente|unicamente|previa)\b|座位数量有限|门票将在故事时间开始前\s*\d+\s*分钟/i.test(attendanceText);
    });
  // Same-day check-in can be mandatory even when the event has no signup form.
  const arrivalInstructions = paragraphs.filter((paragraph) =>
    /^(?:(?:you|volunteers|participants|attendees)\s+)?(?:must\s+)?(?:arrive|(?:check|sign)[ -]in)\s+by\s+\d{1,2}(?::[0-5]\d)?\s*[ap]\.?m\b/i.test(paragraph)
    || /\blimited to the first \w+ (?:participants|attendees|volunteers)\b/i.test(paragraph)
    || /\bmust sign (?:a|the) waiver\b/i.test(paragraph),
  ).map((paragraph) => /[.!?]$/.test(paragraph) ? paragraph : `${paragraph}.`);
  // An optional appointment must not hide the condition on walk-up access.
  // Select only that sentence, since unused booking directions can name a
  // different branch and the source may HTML-encode its paragraph breaks.
  const signupText = text(instructions);
  const signupSentences = signupText.split(/(?<=[.!?])\s+/);
  const walkUpCaveats = signupSentences
    .filter((sentence) => /\b(?:drop[-\s]?ins?|walk[-\s]?ins?)\b[^.!?]*\b(?:availability|space|capacity)\b/i.test(sentence));
  // Read only public signup instructions. The separate instructionsToAttend
  // field can contain meeting credentials or directions for a previous series.
  const zoomInvite = /^(?:please )?email [^\s@]+@[^\s@]+ to receive the Zoom invite\.?$/i;
  const signupDirections = signupSentences
    .filter((sentence, index) => {
      if (isSjplBookingInstruction(event, sentence)) return true;
      // Edenvale publishes appointment directions without a signup provider.
      if (/^(?:please\s+)?(?:call|email)\b.*\bto\s+(?:book|make|schedule)\s+(?:an?|your)\s+appointment\b/i.test(sentence)) return true;
      // Edenvale's volunteer session also has no provider. Keep the public
      // registration number only when the event description confirms it.
      // https://sjpl.bibliocommons.com/events/69c48c77b2f5bfe57aba4568
      const phone = sentence.match(/^to register,? (?:please )?call (\d{3}-\d{3}-\d{4})\.?$/i)?.[1];
      if (!definition.registrationInfo?.provider && phone && text(html).includes(phone)) return true;
      if (definition.registrationInfo?.provider !== "EXTERNAL") return false;
      return /^to register,?\s+(?:please\s+)?(?:call|email)\b/i.test(sentence)
        || /^a placement test is required\.?$/i.test(sentence)
        || zoomInvite.test(sentence)
        || (zoomInvite.test(signupSentences[index - 1] || "")
          && /^registration is accepted on an ongoing basis as Zoom limits allow\.?$/i.test(sentence));
    })
    .map((sentence) => /[.!?]$/.test(sentence) ? sentence : `${sentence}.`);
  const programText = text(html);
  const programSentences = programText.split(/(?<=[.!?])\s+/);
  // Berryessa places the arrival limit before a separate no-signup sentence.
  // Keep the limit visible on the card even when the description is shortened.
  // https://sjpl.bibliocommons.com/v2/events/6b242b85a2cc91003a5722e9
  const arrivalLimits = programSentences.filter((sentence) => FIRST_ARRIVAL_ADMISSION.test(sentence));
  // Description cleanup strips "No registration necessary" with promotional
  // copy. Keep a standalone instruction unless the listing already says
  // drop-in or has other booking terms that could change its meaning.
  // https://sjpl.bibliocommons.com/events/693c7e827ed7c62f00aa31b5
  // https://sccl.bibliocommons.com/events/6b1c5b4e16790829eb8b8439
  const noSignup = /(?:^|[.!?]\s+)No registration necessary[.!](?=\s|$)/i;
  if (noSignup.test(programText) && !signupText && !definition.registrationInfo?.provider
      && !event.registrationUrl && !event.isFull && !event.registrationClosed
      && !/\b(?:register|registration|sign[- ]?up|rsvp|reservations?|reserve|tickets?|appointments?|waitlist|drop[- ]?in|walk[- ]?in)\b/i.test(programText.replace(noSignup, " "))) {
    signupDirections.push("No registration necessary.");
  }
  // Mt. Pleasant publishes reservation methods without an online form.
  // Use only this occurrence's instructions and yield to changed entry rules.
  // https://sjpl.bibliocommons.com/events/6a405cd36db61d2800988012
  if ((event.title || definition.title) === "Crochet Together" && !definition.registrationInfo?.provider
      && /^Call, email, or go to the info desk to reserve a spot\.?$/i.test(signupText)
      && !/\b(?:register|registration|reservations?|reserve|sign[- ]?up|drop[- ]?ins?|walk[- ]?ins?|full|waitlist)\b/i.test(programText)) {
    signupDirections.push(CROCHET_RESERVATION);
  }
  if (definition.registrationInfo?.provider === "EXTERNAL") {
    // Alviso gives the per-registration limit separately from total capacity.
    // https://sjpl.bibliocommons.com/events/69c588e69057005337d09002
    const seats = signupSentences.find(sentence => /^[1-9]\d* seats? per registration\.?$/i.test(sentence));
    if (seats) {
      const count = parseInt(seats, 10);
      signupDirections.push(count === 1 ? "Each registration covers one seat." : "Each registration covers " + count + " seats.");
    }
    // Seven Trees lists the branch for questions and the school for registration.
    // Keep the public signup number only when the program identifies it as Overfelt's.
    // https://sjpl.bibliocommons.com/events/6a21e0423afbb4961bdc1baa
    const phone = signupText.match(/^To register:\s+select a testing date and create an account or call the school at (\(\d{3}\) \d{3}-\d{4})\.(?=\s|$)/i)?.[1];
    if (phone && programText.includes(`Call Overfelt Adult Education Center at ${phone}`)) {
      signupDirections.push(`To register, select a testing date and create an account, or call Overfelt Adult Education Center at ${phone}.`);
    }
  }
  // Book club signup can be in the description alone. Keep the pickup
  // instruction visible even when there is no online registration form.
  const bookPickup = programSentences
    .filter((sentence) => /^(?:sign up|register) and pick up a copy\b/i.test(sentence)
      || /^(?:please visit|drop by) the adult reference desk\b.*\bto (?:register|sign up for the meeting) and pick up a copy\b/i.test(sentence)
      || /^(?:please )?(?:sign up|register) in[- ]person\b.*\breference desk\b/i.test(sentence));
  // Campbell repeats the first meeting requirement on every date of each
  // tween campaign. Use the named meeting, without inferring a signup cutoff.
  const requiredMeeting = programText.match(/\bPlayers must attend (?:our|the) ([A-Z][a-z]+ \d{1,2})(?:st|nd|rd|th)? meeting (?:in order )?to register(?=\.|, as this is when\b)/);
  let attendanceNote = uniqueSentences([
    ...attendanceParagraphs, ...arrivalInstructions, ...arrivalLimits, ...walkUpCaveats, ...signupDirections, ...bookPickup,
    ...(requiredMeeting ? [`Players must attend the ${requiredMeeting[1]} meeting to register.`] : []),
  ]);
  let description = stripHtml(String(html).replace(/<!--[^]*?-->/g, ""), { preserveLists: true });
  // Evergreen's description says "5+" but the public booking instructions
  // say to reserve extra slots for more than five. Check both before using
  // the booking limit and the phone number from this occurrence's panel.
  // https://sjpl.bibliocommons.com/v2/events/6af623c79bd80b004519050d
  if (definition.registrationInfo?.provider === "EXTERNAL" && (event.title || definition.title || "").trim() === "Holiday Wrapping at Evergreen") {
    const booking = signupText.match(/^Register in person or call (\d{3}-\d{3}-\d{4}) and speak with staff to register for this event\. Limit 5 gifts per 15-minute time slot; please register for multiple time slots if you have more than 5 gifts\.$/i);
    const conflicting = "Register to reserve your spot. Limit 5 gifts per 15-minute time slot: Please register for multiple time slots if you have 5+ gifts. " +
      "Walk-ins with fewer than 5 gifts are welcome and will be accommodated as time permits. Registered participants will be given priority.";
    if (booking && description.includes(conflicting)) {
      const note = "Register in person or call " + booking[1] + ". Each 15-minute slot covers up to five gifts. " +
        "Book multiple slots for more than five gifts. Walk-ins with fewer than five gifts can get help as time permits.";
      description = description.replace(conflicting, note + " Registered participants get priority.");
      attendanceNote = uniqueSentences([attendanceNote, note]);
    }
  }
  // The Los Altos Library forms open three days ahead in November and
  // December. The template and unused ordinal still say two. Read the
  // session's explicit date and time before the importer drops the window.
  // https://sccl.bibliocommons.com/v2/events/6a80ab1bb2047800299313ca
  // https://sccl.bibliocommons.com/v2/events/6a80ab613f18f80030bb5970
  const relativeSignup = "You may register for a 10-minute session online beginning two days before the event.";
  const registration = definition.registrationInfo;
  const opening = registration?.registrationStart;
  if (definition.branchLocationId === "LA" && (event.title || definition.title) === "Furry Friends Reading Buddies"
      && description.includes(relativeSignup) && registration?.provider === "BIBLIO_EVENTS"
      && opening?.windowType === "STATIC" && /^\d{4}-\d{2}-\d{2}$/.test(opening.date) && /^T\d{2}:\d{2}$/.test(opening.time)) {
    const start = parseDatePT(event.start || definition.start);
    const at = parseDatePT(opening.date + opening.time);
    const time = displayTime(at);
    if (start && time && opening.date === addIsoDays(isoDate(start), -3)) {
      const day = at.toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "America/Los_Angeles" });
      const unavailable = event.isFull === true || event.registrationClosed === true;
      const note = unavailable ? "" : `Online registration for 10-minute sessions opens ${day} at ${time}.`;
      description = description.replaceAll(relativeSignup, note || "Sessions last 10 minutes.");
      attendanceNote = uniqueSentences([attendanceNote.replaceAll(relativeSignup, note), note]);
    }
  }
  // Preserve the instructor's languages before display cleanup drops the
  // Chinese sentence. Other levels and sessions have different teachers.
  // https://sjpl.bibliocommons.com/events/6a88a8afb2047800299484a7
  if ((event.title || definition.title) === "Basic English Level 0") {
    description = description.replace("write basic sentences 这门课将由一位精通英语和中文的老师授课。",
      "write basic sentences. The teacher speaks English and Chinese.");
  }
  // Both January 6 and 13 belong to the same series. Keep the dated times
  // without inferring a frequency from the conflicting introduction.
  // https://sccl.bibliocommons.com/events/6b21c34d4f94b82ff0523f4f
  // https://sccl.bibliocommons.com/events/6b21c34d4f94b82ff0523f50
  if (event.seriesId === "6b21c34d89c5d52f83607e69") {
    description = description.replace(/^(Join Saratoga Library['’]s )monthly (knit and crochet circle\.)/i, "$1$2");
  }
  // The public signup panel is lost after ingestion. Check both sides of
  // Almaden's recurring conflict here so new dates with consistent rules pass through.
  // https://sjpl.bibliocommons.com/v2/events/69f10f4bfb87a3c2e2ac6ffa
  const duration = "At the Almaden Branch you can make a 30-minute appointment to assist you with:";
  const weeklyLimit = "Limit to one appointment per week per person.";
  if (/^Digital Skills: One-on-One Tech Help for Seniors$/i.test(event.title || definition.title || "")
      && signupText.includes("15- or 30-minute session with our staff. Only one appointment per day, please.")
      && description.includes(duration) && description.includes(weeklyLimit)) {
    description = description.replace(duration, "At the Almaden Branch, you can make an appointment for assistance with:")
      .replace(weeklyLimit, "").replace(/\s+/g, " ").trim();
    attendanceNote = uniqueSentences([
      attendanceNote.replace(weeklyLimit, ""),
      "Confirm session length and how often you can book with Almaden Library.",
    ]);
  }
  // Mt. Pleasant gives phone or in-person reservation instructions in a
  // separate field. Keep both sides of the conflict before losing that field.
  const cooking = COOKING_SESSIONS.get(event.id);
  const arrivalNote = cooking && attendanceNote.replace(/\s+\.$/, ".");
  const cookingConflict = cooking && (event.title || definition.title) === cooking.title
    && (event.start || definition.start) === cooking.start && !definition.isVirtual
    && !registration?.provider && !event.registrationUrl && !event.isFull && !event.registrationClosed
    && signupText === "Call or visit the library and ask the staff to reserve a spot."
    && arrivalNote.endsWith(cooking.arrival)
    && description.includes(cooking.arrival)
    && !/\b(?:regist(?:er|ration)|reservations?|reserve|sign[- ]?up|waitlist|closed|full)\b/i.test(description);
  if (cookingConflict) attendanceNote = arrivalNote;
  return {
    description,
    // These details are merged after the inferred registration field.
    ...(cookingConflict ? { registration: null, attendanceStatus: "needs-confirmation" } : {}),
    ...(sourceAudiences.length ? { sourceAudiences } : {}),
    ...(attendanceNote ? { attendanceNote } : {}),
  };
}

// The card shows the blurb instead of the full description. After copy review,
// keep complete entry conditions, including who signs and who can walk in.
// Only use sentences present in this occurrence's public description.
const COOKING_SESSIONS = new Map([
  // https://sjpl.bibliocommons.com/v2/events/6ae63884de300e00451e4315
  ["6ae63884de300e00451e4315", {
    title: "Family Cooking: Cinnamon Twist", start: "2026-12-22T11:00", limit: 10,
    arrival: "Please arrive early for the start of the event. This is on a first-come, first-served basis. Limited to the first 10 participants.",
    reviewed: "Arrive early. Space is limited to 10 participants on a first-come, first-served basis.",
  }],
  // https://sjpl.bibliocommons.com/v2/events/6a945b4836204e08fbb85177
  ["6a945b4836204e08fbb85177", {
    title: "Family Cooking: Banana Bread", start: "2026-12-29T11:00", limit: 12,
    arrival: "Please arrive early, before the event starts. FIRST-COME, FIRST-SERVED BASIS. LIMITED TO 12 PARTICIPANTS.",
  }],
]);
const VOLUNTEER_GUARDIAN = "Anyone under 15 must volunteer with a parent or guardian.";
const CROCHET_RESERVATION = "Call, email, or visit the information desk to reserve a spot.";
const ENTRY_CONDITIONS = new Map([
  ["San Jose Public Library", new Set([
    "First-time participants must sign a waiver.",
    "A parent or legal guardian must sign the Exercise Program Waiver.",
    "New participants must complete the Exercise Waiver before their first day in the program.",
    "All attendees must sign an Exercise Program Waiver and Release of Liability form.",
    "Participants need a signed waiver before taking part.",
    VOLUNTEER_GUARDIAN,
    "Children age 10 or younger must be accompanied by their parents.",
    "Caregivers must remain in the Children's Area during the program.",
  ])],
  ["Santa Clara County Library", new Set([
    "Parents and caregivers must stay in the Children's Room while their children participate.",
    "Parents, grandparents, and caregivers must stay in the room with children under ten.",
  ])],
  ["Palo Alto City Library", new Set(["Only children need to register."])],
]);

// The three Cupertino book clubs take signups in person. Only retire the
// reviewed Dec 1 opening prompts, preserving any revised dates or desk rules.
const CUPERTINO_CLUB_SIGNUPS = new Map([
  ["2026-12-28/sccl-6afe83a38b254c003ada6a08", "In-person signup opens Tuesday, December 1, at the Cupertino Library Children's Reference Desk."],
  ["2026-12-29/sccl-6afe842e22b92c0041aae375", "In-person registration is required and opens on Tuesday, December 1, at the children's reference desk."],
  ["2026-12-30/sccl-6afe0a7c8b254c003ada4dbf", "Register in person at the Children's Reference Desk beginning December 1."],
]);

export const SJPL_WAITLIST_WARNING = "Check the library’s event page to see whether you can still register or join the waitlist.";

// On Dec 17 both public pages showed "Registration full", a Join waitlist
// button and an ACTIVE registrationWindow. The gateway's registrationClosed
// refers to regular seats. Mahjong's waitlist runs an hour longer.
const SJPL_WAITLISTS = new Map([
  // https://sjpl.bibliocommons.com/v2/events/6a3dafd3c52cdc3600eceb7a
  ["6a3dafd3c52cdc3600eceb7a", {
    title: "Mahjong Club", venue: "Seven Trees Library", start: "2026-12-17T10:00",
    feedCutoff: "2026-12-17T09:00", windowEnd: "2026-12-17T10:00:00",
    note: "The waitlist closes at 10 AM on December 17.",
  }],
  // https://sjpl.bibliocommons.com/v2/events/6ad7ea60ebad22004546bd06
  ["6ad7ea60ebad22004546bd06", {
    title: "3D Printing One-on-One Appointment", venue: "West Valley Library", start: "2026-12-19T12:30",
    feedCutoff: "2026-12-18T00:00", windowEnd: "2026-12-18T00:00:00",
    note: "The waitlist closes at midnight between December 17 and 18.",
  }],
]);

export function reviewedSjplWaitlist(event, start, closesBy) {
  const rule = SJPL_WAITLISTS.get(event.id);
  if (!rule || event.definition?.title !== rule.title || +start !== +parseDatePT(rule.start)
      || +closesBy !== +parseDatePT(rule.feedCutoff)) return null;
  return { status: "ACTIVE", closesBy: parseDatePT(rule.windowEnd) };
}

function showWaitlist(event, nowMs) {
  if (!event.id?.startsWith("sjpl-")) return event;
  const rule = SJPL_WAITLISTS.get(event.id.slice(5));
  if (!rule || event.registration !== "full" || event.attendanceStatus
      || event.title !== rule.title || event.venue !== rule.venue
      || event.date !== rule.start.slice(0, 10) || event.time !== displayTime(parseDatePT(rule.start))
      || event.registrationClosesBy !== parseDatePT(rule.windowEnd).toISOString()) return event;
  const note = (event.attendanceNote || "").replace(rule.note, "").trim();
  if (/\b(?:waitlist|registration (?:has )?(?:closed|reopened))\b/i.test(note + " " + event.description)) return event;
  const closed = nowMs >= Date.parse(event.registrationClosesBy);
  const message = closed ? rule.note.replace("closes", "closed") : rule.note;
  return { ...event, registration: closed ? "closed" : "full", attendanceNote: [message, note].filter(Boolean).join(" ") };
}

// These public signup panels close before the event. Other library timestamps
// can be upper bounds for a series, so only display the verified windows.
// https://sjpl.bibliocommons.com/v2/events/6b04cf823d5323298876772e
// https://sjpl.bibliocommons.com/v2/events/691e381d06078d360078c464
const EARLY_SIGNUPS = new Map([
  ["sjpl-6b04cf823d5323298876772e", {
    date: "2026-12-18", time: "4:00 PM", venue: "King Library", title: "AI Tech Night for Families",
    cutoff: "2026-12-17T08:00:00.000Z", when: "at midnight between December 16 and 17",
    // On Dec 17 the public panel confirmed registration had ended, with no waitlist option.
    waitlistClosed: true,
    original: "Registration is required.", note: "",
  }],
  ["sjpl-691e381d06078d360078c464", {
    date: "2026-12-17", time: "5:00 PM", venue: "Vineland Library", title: "Volunteer Away Your Fines - Vineland",
    cutoff: "2026-12-17T20:00:00.000Z", when: "at noon on December 17",
    original: "Registration required.", note: "Space is limited. Registration required. " + VOLUNTEER_GUARDIAN,
  }],
  // The public booking panel and its windowEnd both give Dec 18 at 00:00
  // Pacific. Only replace this occurrence's observed 5 PM relative rule.
  // https://sjpl.bibliocommons.com/v2/events/69556c831e64afd01e51af5b
  ["sjpl-69556c831e64afd01e51af5b", {
    date: "2026-12-19", time: "12:00 PM", venue: "Alum Rock Library", title: "Volunteer Away Your Fines",
    feedCutoff: "2026-12-19T01:00:00.000Z",
    cutoff: "2026-12-18T08:00:00.000Z", when: "at midnight between December 17 and 18",
    original: "Registration required.", note: "",
  }],
]);

function showEarlySignup(event, nowMs) {
  // King Library's Dec 18 booking panel says registration has ended. The
  // description separately allows walk-ins if there are places left.
  // https://sjpl.bibliocommons.com/v2/events/6ac40913de300e0045186d96
  if (event.id === "sjpl-6ac40913de300e0045186d96" && event.venue === "King Library"
      && event.title === "Everyone Can Create: Winter Holidays Vision Board"
      && event.date === "2026-12-19" && event.time === "3:00 PM" && event.endTime === "4:30 PM"
      && event.registrationClosesBy === "2026-12-18T20:00:00.000Z" && nowMs >= Date.parse(event.registrationClosesBy)
      && ["required", "closed"].includes(event.registration)) {
    const walkIn = "If space remains, students in grades 3–6 can walk in on Saturday and sign in before 3 PM.";
    const warning = event.attendanceStatus === "needs-confirmation" ? SJPL_WAITLIST_WARNING.replace("’", "'") + " " : "";
    if ((event.attendanceStatus && !warning) || event.attendanceNote?.replace("’", "'") !== warning + walkIn) return event;
    const language = "This series is taught in English only.";
    const signup = "Registration is recommended. " + language + " Registration closes at 12 PM the day before class. ";
    const previous = [signup + warning + walkIn, signup + walkIn].find(s => event.description.includes(s));
    if (!previous || /\b(?:waitlist|registration|walk[- ]?ins?)\b/i.test(event.description.replace(previous, ""))) return event;
    const attendanceNote = "Advance registration closed at noon on December 18. " + walkIn;
    const listing = { ...event, registration: "closed", attendanceNote,
      description: event.description.replace(previous, language + " " + attendanceNote) };
    delete listing.attendanceStatus;
    return listing;
  }
  const rule = EARLY_SIGNUPS.get(event.id);
  if (!rule || event.date !== rule.date || event.time !== rule.time || event.venue !== rule.venue
      || event.title !== rule.title
      || (event.registrationClosesBy !== rule.cutoff
        && (!rule.feedCutoff || event.registrationClosesBy !== rule.feedCutoff))) return event;
  const closed = nowMs >= Date.parse(rule.cutoff);
  // Once the later feed cutoff passes, Alum Rock arrives closed with the
  // old clock and no notice. Correct that timestamp without reopening it.
  const closedAtFeedCutoff = closed && rule.feedCutoff && event.registration === "closed"
    && event.registrationClosesBy === rule.feedCutoff && nowMs >= Date.parse(rule.feedCutoff);
  if (event.registration !== "required" && !closedAtFeedCutoff) return event;
  // A refresh adds this warning when the feed cannot resolve a waitlist.
  // Never clear a different warning or infer a waitlist closure from time alone.
  const verifiedClosure = closed && rule.waitlistClosed && event.attendanceStatus === "needs-confirmation"
    && event.attendanceNote?.replace("'", "’") === SJPL_WAITLIST_WARNING;
  if (event.attendanceStatus && !verifiedClosure) return event;
  const deadline = "Registration closes " + rule.when + ".";
  const reviewed = rule.note ? rule.note.replace(rule.original, deadline) : deadline;
  const retained = event.attendanceNote === reviewed;
  const original = retained ? deadline : rule.original;
  if (!retained && !verifiedClosure && (event.attendanceNote || "") !== rule.note) return event;
  if (!event.description.includes(original)
      || /\b(?:deadline|registration (?:closes|ends|has reopened|is (?:now )?open)|walk-ins?|waitlist)\b/i.test(event.description.replace(original, ""))) return event;

  const message = closed ? "Registration closed " + rule.when + "." : deadline;
  const listing = {
    ...event,
    registration: closed ? "closed" : "required",
    registrationClosesBy: rule.cutoff,
    description: event.description.replace(original, message),
    attendanceNote: reviewed.replace(deadline, message),
  };
  if (verifiedClosure) delete listing.attendanceStatus;
  return listing;
}

export function libraryDetailsAtPublication(event, nowMs) {
  const listing = groupLibraryInstructions(event, nowMs);
  return listing.source === "San Jose Public Library" && !listing.virtual && listing.description
    ? showWaitlist(showEarlySignup(listing, nowMs), nowMs) : listing;
}

function groupLibraryInstructions(event, nowMs) {
  const conditions = ENTRY_CONDITIONS.get(event.source);
  if (!conditions || event.virtual || !event.description) return event;
  const sjpl = event.source === "San Jose Public Library";
  if (event.source === "Palo Alto City Library" && !["required", "full", "closed"].includes(event.registration)) return event;
  let { description } = event;
  if (event.source === "Santa Clara County Library" && event.venue === "Cupertino Library"
      && event.registration === "required" && !event.attendanceStatus
      && nowMs >= Date.parse("2026-12-02T00:00:00-08:00")) {
    const opening = CUPERTINO_CLUB_SIGNUPS.get(event.date + "/" + event.id);
    const desk = "Register in person at Cupertino Library's children's reference desk.";
    if (opening && description.includes(opening)) {
      description = description.replace(opening, desk);
      if (event.attendanceNote === opening) event = { ...event, attendanceNote: desk };
    }
    // Group the eligibility and book instructions around the current signup
    // directions. Keep both grade ranges if the library ever gives different ones.
    if (opening && description.includes(desk)) {
      description = description.replace(
        /^This month's Freedom Readers Book Club pick for grades (\d+–\d+) is (.+?) (Children must currently be in grades \1 to join the Freedom Readers Book Club\.)/,
        "$3 This month's pick is $2",
      ).replace(
        "A copy of the book will be provided. Please read the book before the meeting and bring it with you.",
        "You'll receive a copy of the book. Please read it before the meeting and bring it with you.",
      );
    }
  }
  // Alviso's signup panel supplies the closing time separately. Leave the
  // waiver, deadline and any new registration window intact.
  if (sjpl && event.id === "sjpl-6b0f0c3e2c76170041d02b2b" && event.date === "2026-12-19"
      && event.venue === "Alviso Library" && nowMs >= Date.parse("2026-12-05T10:00:00-08:00")) {
    description = description.replace(" Registration opens December 5, 2026, at 10:00 a.m.", "")
      .replace("Lunch is from noon to 12:30 p.m. Please bring your own lunch.",
        "Bring your own lunch for the break from noon to 12:30 p.m.")
      .replace("Participants need a signed waiver before taking part. You'll receive a copy by email. Copies will also be available when you arrive.",
        "Participants need a signed waiver before taking part. You'll receive the form by email and can also pick up a copy when you arrive.");
  }
  // Cambrian's four activities total 70 minutes, the prose says 75 and
  // the calendar reserves 90. Keep the slot and the individual activities.
  // https://sjpl.bibliocommons.com/v2/events/69f53d6c24bd39b0b5e92c3a
  if (sjpl && event.venue === "Cambrian Library" && event.title === "Community Yoga and Heartfulness Meditation") {
    // The copy pass splits the activity list into sentences before publication.
    // Match both versions exactly so a revised breakdown keeps its new total.
    const total = "The program lasts 75 minutes and is designed for adults and seniors. ";
    const schedules = [
      "It includes 5 minutes for introductions, 35 minutes of yoga and pranayama (such as hatha or arkaya yoga), " +
        "5 minutes to change positions, and 25 minutes of hands-on Heartfulness relaxation and meditation.",
      "After 5 minutes of introductions, you'll practice yoga and pranayama for 35 minutes. Yoga styles may include hatha or arkaya. " +
        "You'll have 5 minutes to change positions before 25 minutes of hands-on Heartfulness relaxation and meditation.",
    ];
    for (const schedule of schedules) {
      description = description.replace(total + schedule, "The program is designed for adults and seniors. " + schedule);
    }
  }
  const terms = description.split(/(?<=[.!?])\s+/).filter(sentence =>
    (conditions.has(sentence) && !event.blurb?.includes(sentence))
    || (sjpl && FIRST_ARRIVAL_ADMISSION.test(sentence))
    || (sjpl && /^If space remains, students in grades \d+[-–]\d+ can walk in on Saturday and sign in before \d{1,2}(?::\d\d)? [AP]M\.$/.test(sentence))
  );
  // Keep the conflicting terms together on both the event card and detail page.
  const cooking = sjpl && event.id?.startsWith("sjpl-") && COOKING_SESSIONS.get(event.id.slice(5));
  if (cooking && event.title === cooking.title && event.date === cooking.start.slice(0, 10)
      && !event.registration && event.attendanceStatus === "needs-confirmation"
      && event.venue === "Mt. Pleasant Library") {
    // The attendance and description passes use different capitalization.
    const arrival = [cooking.arrival, cooking.reviewed].find(rule => rule
      && event.attendanceNote?.toLowerCase().endsWith(rule.toLowerCase()));
    const start = arrival ? description.toLowerCase().indexOf(arrival.toLowerCase()) : -1;
    if (start >= 0) {
      const note = `Mt. Pleasant Library's event page says to arrive early and limits the class to the first ${cooking.limit} participants. ` +
        "Its signup instructions say to call or visit to reserve a spot. Check with the library before going.";
      return { ...event, attendanceNote: note, description: description.slice(0, start) + note + description.slice(start + arrival.length) };
    }
  }
  // Keep the same-day signup and the guarantee together on the studio card.
  // https://sjpl.bibliocommons.com/v2/events/6927797a0886c5530056c25d
  if (sjpl && event.title === "TeenHQ MakerSpace Studio" && event.venue === "King Library"
      && !event.attendanceNote && (!event.registration || event.registration === "none") && !event.attendanceStatus) {
    const signup = description.match(/(?:^|[.!?]\s+)(In-person sign-up starts at \d{1,2}:[0-5]\d [ap]\.m\. on the day of the event\. The first five teens are guaranteed a spot\.)/);
    if (signup) terms.push(signup[1]);
  }
  if (!terms.length && description === event.description) return event;
  const attendanceNote = uniqueSentences([event.attendanceNote, ...terms]);
  // Only now is the card note complete. Group its sentences in the description
  // so the detail page can show them once. Keep different instructions separate.
  if (sjpl && attendanceNote && !description.includes(attendanceNote)) {
    const grouped = description
      .replace(
        /(A parent or legal guardian must sign the Exercise Program Waiver\.) (You can pick up a form at the information desk \d+ days before the event or before class starts\. Bring the signed form to class\.) (Pick up tickets at the information desk \d+ minutes before class starts\.)/,
        "$3 $1 $2",
      )
      .replace(
        /(The first \d+ participants to arrive will be admitted\.) (No registration is available or required\.) (All attendees must sign an Exercise Program Waiver and Release of Liability form\.)/,
        "$2 $1 $3",
      )
      .replace(
        /(Anyone under \d+ must volunteer with a parent or guardian\.) (No experience or special skills are needed\. Training and supplies will be provided\.) (Space is limited\. Registration required\.)/,
        "$2 $3 $1",
      );
    if (grouped.includes(attendanceNote)) {
      description = grouped;
    } else if (event.attendanceNote === CROCHET_RESERVATION && terms.length === 1 && description.endsWith(terms[0])) {
      description = description.slice(0, -terms[0].length) + attendanceNote;
    } else if (/^(?:Volunteer Away Your Fines\b|Branch Buddy Volunteering for Families$)/.test(event.title)
        && attendanceNote.endsWith(" " + VOLUNTEER_GUARDIAN)
        && description.includes(" " + VOLUNTEER_GUARDIAN + " No experience or special skills are needed.")) {
      // Keep signup and age rules together in the note, including any waitlist warning.
      description = description.replace(" " + VOLUNTEER_GUARDIAN, "");
      if (attendanceNote.endsWith(" Space is limited. " + VOLUNTEER_GUARDIAN)) {
        description = description.replace(/ Space is limited\.$/, "");
      }
      if (event.venue === "King Library" && attendanceNote.startsWith("To register, please call or email to allow us to plan for your visit.")) {
        description = description.replace(
          /To register, call (\d{3}-\d{3}-\d{4}) or email (\S+@\S+) so the library can plan for your visit\.$/,
          "The registration phone number is $1 and the email address is $2.",
        );
      }
      if (event.venue === "Edenvale Library") {
        const [checkIn] = attendanceNote.split(" To register, please call ");
        if (checkIn.startsWith("The session at Edenvale Branch Library is limited to the first ")
            && /Sign the provided waiver\. A parent must sign for anyone under \d+\.$/.test(checkIn)) {
          description = description.replace(" " + checkIn, "");
        }
      }
    }
  }
  return { ...event, description, ...(attendanceNote ? { attendanceNote } : {}) };
}

function uniqueSentences(paragraphs) {
  const seen = new Set();
  const out = [];
  for (const paragraph of paragraphs) {
    for (const sentence of String(paragraph || "").split(/(?<=[.!?])\s+/)) {
      const trimmed = sentence.trim();
      if (!trimmed) continue;
      const clean = FIRST_ARRIVAL_ADMISSION.test(trimmed)
        ? trimmed.replace(/^(?:the )?first /i, "The first ")
        : trimmed;
      const key = clean.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(clean);
    }
  }
  return out.join(" ");
}
