// Copy-desk repairs reviewed on 2026-10-29 (initial audit: 167cec15). Match only the
// supplying source and the affected phrase; new source facts outside it flow
// through unchanged. No event-ID lookup or historical description restore.
// Apply after prose casing and cached/generated blurbs have been selected, so
// raw capitalization and cache hits cannot undo an approved grammar repair.
const SCCLD_READERS_ADVISORY_EDIT = [/\breader's advisory aids\b/gi, "readers' advisory tools"];

const SCCLD_BABY_SIGN_LANGUAGE_EDIT = ["learn basic American Sign Language signs to communicate", "learn basic signs in American Sign Language to communicate"];
const SCCLD_BABY_SIGN_AGE_EDIT = [
  /This program is for infants and prewalking babies only, ages (\d+)[-–](\d+) months\./g,
  "This program is for infants and prewalking babies ages $1–$2 months only.",
];

const SCCLD_SENSORY_PLAY_AUDIENCE_EDIT = [
  "For babies and toddlers with their parent/caregivers.",
  "The program is for babies and toddlers with their parents or caregivers.",
];

const SCCLD_WHY_WE_SLEEP_TITLE_EDIT = [
  /\bWhy we sleep: unlocking the power of sleep and dreams\b/gi,
  "Why We Sleep: Unlocking the Power of Sleep and Dreams",
];
// Use the author and publisher spellings in both new copy and cached blurbs.
// https://www.writingandsnacks.com/happy-town/
// https://www.penguinrandomhouse.com/books/691514/mexikid-by-pedro-martin/
// https://www.sitamacmillan.com/authourlife
const SCCLD_BOOK_CREDIT_EDITS = [
  ["Happy Town by Greg Van Eekhout", "Happy Town by Greg van Eekhout"],
  [/\bMexi ?[Kk]id by Pedro Mart[ií]n\b/g, "Mexikid by Pedro Martín"],
  // The library splits Storycatcher. Prose normalization also splits MacMillan.
  [/\bSarah Ponakey, Story Catcher(?= and Maskwa['’]s Tipi Tales\b)/g, "Sarah Ponakey, Storycatcher"],
  [/\bSita Mac Millan\b/g, "Sita MacMillan"],
];
const SCCLD_BOOK_DISCUSSION_EDITS = [
  [
    "Register in-person at the Children's Reference Desk beginning December 1st.",
    "Register in person at the Children's Reference Desk beginning December 1.",
  ],
  [
    /Please sign up in person beginning (Tuesday, [A-Z][a-z]+ \d{1,2})(?:st|nd|rd|th) at the Cupertino Library Children's Reference Desk\./g,
    "In-person signup opens $1, at the Cupertino Library Children's Reference Desk.",
  ],
  ["our monthly book club meeting, as we discuss", "our monthly book club meeting to discuss"],
  [/^Join us for our monthly book club meeting to discuss both fiction and non-fiction contemporary titles\./g, "This monthly book club discusses contemporary fiction and nonfiction."],
  ["Space is limited, and regular/ongoing attendees do not need to register.", "Space is limited. Regular attendees do not need to register."],
  ["to join the monthly email reminders, and to obtain permission to pick up a copy of the books.", "to receive monthly reminders and get permission to pick up copies of the books."],
];

const LIBRARY_CAPACITY_EDIT = ["Free, with limited capacity.", "Admission is free, but space is limited."];
const LIBRARY_GRADE_RANGE_EDIT = [/\bgrades K-(\d{1,2})\b/g, "grades K–$1"];
const SJPL_STORYTIME_CAREGIVER_EDIT = [
  "A parent/caregiver must accompany the child for all the sessions. Due to limited seating, we request that only 1 caregiver per child attend.",
  "A parent or caregiver must accompany each child at every session. Because seating is limited, the library asks that only 1 caregiver attend per child.",
];
// Retained copy goes through the generic hyphenation pass before these publisher edits.
const SJPL_SESSION_ORDER_EDIT = [/\b(Tutoring is|Sessions are) first-come, first-served\./g, "$1 first come, first served."];
const SJPL_TUTORING_AVAILABILITY_EDIT = [
  "Pre-registration not required. However, tutoring sessions are available on a first-come, first-served basis, and the availability of sessions may be limited depending on the number of volunteers and/or participating children.",
  "No advance registration is required. Tutoring is first come, first served. The number of sessions may depend on how many volunteers and children attend.",
];
const SJPL_READING_DROP_IN = "Pre-registration is not required. Children can drop in for a story at any time during the program.";
const SJPL_READING_SESSION_EDITS = [
  [
    "Pre-registration not required. However, reading sessions are available on a first-come, first-served basis and the duration of reading sessions may be limited depending on the number of participating students.",
    "No advance registration is required. Sessions are available on a first-come, first-served basis. Session length may depend on how many students attend.",
  ],
  [
    "Pre-registration not required. However, reading sessions are available on a first-come, first-served basis and the duration of reading sessions may be limited depending on the number of volunteers and/or participating students.",
    "No advance registration is required. Sessions are available on a first-come, first-served basis. Session length may depend on how many volunteers and students attend.",
  ],
  [
    "Pre-registration not required. However, reading sessions are available on a first-come, first-served basis and the duration of reading sessions may be limited depending on the number of volunteers and/or participating children.",
    "No advance registration is required. Sessions are first come, first served. Session length may depend on how many volunteers are available and how many children attend.",
  ],
  [
    /Pre-registration not required\. However, reading sessions are available on a first-come, first-served basis and the duration of reading sessions will be (\d+) minutes\./g,
    "No advance registration is required. Sessions last $1 minutes and are available on a first-come, first-served basis.",
  ],
  ["provided there are no other participants).", "provided there are no other participants.)"],
];

const SJPL_TINKERCAD_PICKUP = "Learn the basics of 3D design in Tinkercad. The library will print your project for you to pick up later.";
const SJPL_FRONT_DESK_TICKET_EDIT = [
  /Space is limited to (\d+) participants, and tickets will be available at the Front Desk (one hour|\d+ minutes) before the event begins to secure a spot\./g,
  "Space is limited to $1 participants. Tickets are available at the front desk starting $2 before the event begins.",
];

const SJPL_CAPACITY_COUNT_EDIT = [/\bFree, with limited capacity of (\d+) participants\./g, "Free. Capacity is limited to $1 participants."];
const SJPL_STORYTIME_ADMISSION_EDITS = [
  ["Please note that this will be an indoor program.", "The program takes place indoors."],
  [
    /Free\. Capacity is limited to (\d+) participants\. Tickets are required to enter\./g,
    "Admission is free, but tickets are required. Space is limited to $1 participants.",
  ],
  // Run after the longer ticket and room instructions that include these phrases.
  LIBRARY_CAPACITY_EDIT,
  ["Seating for Storytime is available on a first-come, first-served basis.", "Seating is first come, first served."],
  [
    /Seating( in the \d+(?:st|nd|rd|th)-floor Community Room)? is first-come, first-served\./g,
    "Seating$1 is first come, first served.",
  ],
];
const SJPL_STORYTIME_TICKET_COPY = "Seating is first come, first served. The library hands out a limited number of tickets at the information desk 30 minutes before storytime.";
const SJPL_STORYTIME_TICKET_EDITS = [
  // The signup panel can repeat the description. Keep both if the pickup times differ.
  [
    /(A limited number of tickets will be distributed at the Information Desk (\d+) minutes before storytime starts\.) A limited number of tickets will be distributed at the Information Desk \2 minutes prior to the start of Storytime\./g,
    "$1",
  ],
  [
    /Seating for [Ss]torytime is available on a first-come, first-served basis\. A limited number of tickets will be distributed at the Information Desk 30 minutes (?:prior to the start of Storytime|before storytime starts)\./g,
    SJPL_STORYTIME_TICKET_COPY,
  ],
  // The general prose pass rehyphenates this sentence on retained listings.
  [SJPL_STORYTIME_TICKET_COPY.replace("first come, first served", "first-come, first-served"), SJPL_STORYTIME_TICKET_COPY],
];
const SJPL_MUSIC_SESSION_EDITS = [
  ["Story Time tickets required.", "Storytime tickets are required."],
  ["for those that weren't able to make it inside for this event.", "for those who couldn't get into this session."],
  [
    /Free, (\d+)-person maximum\. Storytime tickets are required\. Another event, Music and Movement B, will start at (\d{1,2}:\d{2}) for those who couldn't get into this session\./g,
    "This session is free and limited to $1 people. Storytime tickets are required. If you can't get a spot, Music and Movement B starts at $2.",
  ],
];
const SJPL_BEDAZZLING_EDIT = [
  /This program is first-come, first-served, up to (\d+) teens\. Please arrive as close to the start of the program as possible since bedazzling can be an involved and time consuming process\./g,
  "The program is open to the first $1 teens who arrive. Please arrive as close to the start as possible, since bedazzling takes time.",
];
const SJPL_DESK_PICKUP_EDIT = [
  /Due to limited capacity, tickets will be available at the desk (\d+) minutes prior to the start of the program\./g,
  "Space is limited. Tickets are available at the desk starting $1 minutes before the program.",
];
const SJPL_PICKLING_EDIT = [
  /No registration needed, but space is limited\. The first (\d+) households to receive a ticket will be able to bring home one jar of their own handmade pickles to use at home\. Tickets will be available at the Information Desk beginning one hour before the event\./g,
  "No registration is needed, but space is limited. The first $1 households to get a ticket can each take home one jar of pickles they make. Tickets are available at the information desk starting one hour before the event.",
];
const SJPL_DROP_IN_HELP_EDIT = [
  "No appointment necessary. Patrons will be helped on a first-come, first-served basis. Appointment times may be limited depending on patron demand.",
  "No appointment is needed. Help is available on a first-come, first-served basis. Appointment times may be limited when demand is high.",
];
const SJPL_STORYTIME_SECOND_SESSION_EDIT = [
  "Seating for Storytime is available on a first-come, first-served basis. A limited number of tickets will be distributed at the Information Desk before Storytime. A second Storytime will be held if many families miss the first one.",
  "Seating is first come, first served. The library hands out a limited number of tickets at the information desk before storytime. If many families miss the first session, the library will hold a second one.",
];
const SJPL_STORYTIME_OVERFLOW_EDIT = [
  /A second Storytime will be provided at (\d{1,2}:\d{2} [ap]\.m\.),? if necessary\. This storytime is also first-come, first-served, with a limited (?:number|amount) of tickets available,? once the (\d{1,2}:\d{2} [ap]\.m\.) Storytime has reached capacity\./g,
  "The library will hold a second storytime at $1 if needed. Once the $2 session fills, a limited number of tickets for the second session will be available on a first-come, first-served basis.",
];
const SJPL_STORYTIME_OVERFLOW_SEATING_EDIT = [
  /Seating for Storytime is available on a first-come, first-served basis\.(?= The library will hold a second storytime at )/g,
  "Seating is first come, first served.",
];
const SJPL_COLLEGE_CAPACITY_EDIT = [
  "Space is limited to keep interactions more personalized for each individual.",
  "Space is limited so the volunteer can give each student individual attention.",
];
const SJPL_CHILD_TICKET_EDIT = [
  /Seating for storytime is available on a first-come, first-served basis\. A limited number of tickets will be distributed at the information desk (\d+) minutes prior to the start of storytime\. Child must be present to receive a ticket\./gi,
  "Seating is first come, first served. The library hands out a limited number of tickets at the information desk $1 minutes before storytime. Each child must be present to receive a ticket.",
];
const SJPL_COMMUNITY_ROOM_SEATING_EDIT = [
  /Seating for storytime is available on a first-come, first-served basis in our (\d+(?:st|nd|rd|th)) floor Community Room\./gi,
  "Seating in the $1-floor Community Room is first come, first served.",
];
const SJPL_DESK_TICKET_COPY = "Tickets are available at the desk 30 minutes before the program starts. Everyone attending needs a ticket and must be present to get one.";
const SJPL_HAPPY_BIRDS_TICKET_EDIT = [
  "No tickets and one combined program (no storytime A and B tickets are required).",
  "There is one combined program. No tickets are required.",
];
const SJPL_TICKETS_AND_PARTICIPATION_EDIT = ["Tickets and Participation Free.", "Tickets and Participation: Free."];
const SJPL_ONLINE_SIGNUP_COPY = "Register online. For help registering, call or visit the library's information desk.";
const SJPL_TECH_APPOINTMENT_EDITS = [
  [/\bBook an Appointment[.:]? Assistance is by appointment only\./g, "Appointments are required."],
  ["Limit to one appointment per week per person.", "Each person can book one appointment per week."],
  [
    /For questions or to schedule an appointment, call (\(\d{3}\) \d{3}-\d{4}) or send an email to ([\w.+-]+@[\w.-]+\.[A-Za-z]{2,}) to schedule an appointment\./g,
    "For questions or to book, call $1 or email $2.",
  ],
];
const SJPL_TECH_MENTOR_LIST = "Our Tech Mentor assistance includes, but is not limited to, basic smartphone, tablet, and computer help; " +
  "setting up and using email; downloading and using apps; making video calls (Zoom, FaceTime, Google Meet, etc.); " +
  "browsing the internet (search engine basics, making simple searches, etc.); navigating the SJPL website and digital resources";
const SJPL_TECH_MENTOR_EXAMPLES = "A Tech Mentor can help with basic smartphone, tablet, and computer tasks. " +
  "Examples include setting up and using email, downloading and using apps, making video calls with Zoom, FaceTime, or Google Meet, " +
  "browsing the web, running simple searches, ";
const SJPL_ALMADEN_TECH_INTRO = "Do you have questions or need assistance with technology? At the Almaden Branch, you can make";
const SJPL_ALMADEN_TECH_LIST = "Learning to use Libby from OverDrive to read ebooks and listen to e-audiobooks; " +
  "Finding e-books from Enki; Accessing the New York Times and/or the San Jose Mercury News online; " +
  "Accessing and searching Consumer Reports; Learning a new language with Mango; Connecting to Wi-Fi/hotspots; " +
  "Using Discover & Go to reserve free or reduced tickets to local museums and attractions; " +
  "Navigating the SJPL website; Checking out a 7-day pass to access Great Courses from Libby; " +
  "Using the library's pay-to-print system; Walking you through a Digital Skills Building Pathways lesson; And much more!";
const SJPL_ALMADEN_TECH_LIST_VARIANT = SJPL_ALMADEN_TECH_LIST
  .replace("free or reduced tickets", "free or reduced-price tickets")
  .replace(
    "; Walking you through a Digital Skills Building Pathways lesson; And much more!",
    " and working through a Digital Skills Building Pathways lesson, among other topics.",
  );
const SJPL_ALMADEN_TECH_COPY = "Get help using Libby from OverDrive to read ebooks and listen to audiobooks, finding ebooks from Enki, " +
  "reading the New York Times and the San Jose Mercury News online, or accessing and searching Consumer Reports. " +
  "You can also get help learning a language with Mango, connecting to Wi-Fi or a hotspot, or using Discover & Go " +
  "to reserve free or reduced-price tickets to local museums and attractions. " +
  "Other topics include navigating the SJPL website, checking out a 7-day pass to Great Courses through Libby, " +
  "using the library's pay-to-print system, and working through a Digital Skills Building Pathways lesson.";
const SJPL_ALMADEN_SHORT_LIST_COPY = SJPL_ALMADEN_TECH_COPY.replace(
  "reading the New York Times and the San Jose Mercury News online, or accessing and searching Consumer Reports.",
  "or reading either the New York Times or the San Jose Mercury News online.",
);
const SJPL_FIRST_COME_MATERIALS_EDIT = [
  "This event is first-come, first-served. Materials are limited to",
  "Space is available on a first-come, first-served basis. Materials are limited to",
];
const SJPL_EASY_TECH_VOICE_ASSISTANT_COPY = "On November 28, learn to turn on and use Siri or Google Assistant. Practice checking the weather, setting timers, and making calls. You'll also learn to manage privacy settings and shortcuts.";
// https://www.vexrobotics.com/v5/products/vexcode
// Description normalization can split the already-correct spelling into "VE Xcode".
const SJPL_VEXCODE_EDIT = [/\b(?:VEX\s*code|VE Xcode)\b/gi, "VEXcode"];
const SJPL_MOEMS_EDIT = [/\bMoems(?= (?:Math Olympiad|math competition|competition)\b)/gi, "MOEMS"];
const SJPL_EDENVALE_CAPACITY_EDIT = [
  /This event will be happening at the Edenvale Branch Library and will be limited to the first ([\w-]+) participants only\./g,
  "The session at Edenvale Branch Library is limited to the first $1 participants.",
];
const SJPL_BRANCH_BUDDY_TASKS = [
  "Book cover cleaning – Use disinfecting wipes to reinvigorate dingy books.",
  "Bookshelves – Dust shelves and organize library materials.",
  "Deep cleaning computers – Use disinfecting wipes to disinfect computer mice and mouse pads and compressed air to remove any dust particles or debris.",
  "Material inspection – Check books for torn pages, pen marks, etc.",
].join(" ");
const SJPL_BRANCH_BUDDY_TASK_COPY = "Volunteers will clean book covers with disinfecting wipes, dust shelves, and organize library materials. They will also use disinfecting wipes on computer mice and mouse pads, clear dust and debris with compressed air, and check books for damage such as torn pages or pen marks.";

const SJPL_KING_FINES_TASKS = "Volunteers will be responsible for: Bookshelves – Dust shelves and organize library materials. " +
  "Deep cleaning computers – Use disinfecting wipes to disinfect computer mice and mouse pads and compressed air to remove any dust particles or debris. " +
  "Material inspection – Check books for torn pages, pen marks, etc. Book cover cleaning – Use disinfecting wipes to reinvigorate dingy books; " +
  "Other special projects as needed.";
const SJPL_KING_FINES_TASK_COPY = SJPL_BRANCH_BUDDY_TASK_COPY + " Volunteers may also help with special projects as needed.";

const SCCLD_BOOK_BUGS_DECEMBER_INTRO = "Are you a second or third grader? Do you like to read books and talk about them with other kids? Then The Book Bugs Club is for you! Our December book selection is The Storm by Cynthia Rylant. At our book club meeting, we will discuss the book and enjoy a fun craft or activity.";
const SCCLD_BOOK_BUGS_DECEMBER_COPY = `${SCCLD_BOOK_BUGS_DECEMBER_INTRO} Please pick up a copy of the book at the Children's Desk at Los Altos Library or at Woodland Library to check out. Please read the book at home before our meeting. Space is limited. This event will take place in the Los Altos Library Orchard Room.`;
const SCCLD_BOOK_BUGS_DECEMBER_ATTENDANCE = "Check out a copy at the Los Altos Library Children's Desk or at Woodland Library. Please read the book at home before the meeting. Space is limited. We'll meet in the Los Altos Library Orchard Room.";

const SCCLD_LEGO_CLUB_BUILD_EDIT = ["are welcome to play and create with LEGOs", "can build with LEGO bricks"];

const SCCLD_ONLINE_REGISTRATION_EDIT = [
  "Space is limited and Online Registration is required.",
  "Space is limited. Online registration is required.",
];

// The same invitation appears in both fields even after the workshop fills.
// Keep the organizer's request without implying that seats are available.
const SCCLD_LIMITED_SPACE_EDIT = [
  "Space is limited, so please register if you'd like to attend this program!",
  "Space is limited, so the library asks participants to register.",
];

const SCCLD_RAILWAY_YOGA_BLURB =
  "Kids ages $1–$2 can stretch, breathe, and move in a yoga session inspired by the Railway Rollick Play Space. Registration is online.";

const SCCLD_PORTRAIT_ARRIVAL_EDIT = [
  "Spaces are limited and available on a first-come, first-served basis, so make sure to arrive on time!",
  "Please arrive on time. The library offers a limited number of spots on a first-come, first-served basis.",
];
const SCCLD_DROP_IN_SPACE_EDIT = [
  "No registration required. Space is limited. First-come, first-served.",
  "No registration is required. Space is limited, with spots available on a first-come, first-served basis.",
];
const SCCLD_NO_REGISTRATION_SPACE_EDITS = [
  [
    "No registration required, space available on a first-come, first-served basis.",
    "No registration required. Space is available on a first-come, first-served basis.",
  ],
  ["No registration is required but space is limited.", "No registration is required, but space is limited."],
];

const SCCLD_CUPERTINO_ESL_MEETING_EDIT = [
  /We will be holding ongoing weekly meetings in (Room [A-Z0-9-]+ on the [a-z0-9-]+ floor)\./g,
  "The club meets weekly in $1.",
];
const SCCLD_WEEKLY_SIGNUP_EDIT = [
  "Space is limited and online registration is required. Registration will open one week prior to each meeting.",
  "Space is limited, and online registration is required. Registration opens one week before each meeting.",
];
const SCCLD_TECH_HELP_EDIT = [
  "We can help you with one-on-one instruction. Please be aware that space and time are limited, and help is given on a first-come, first-served basis.",
  "We offer one-on-one help on a first-come, first-served basis. Space and time are limited.",
];
const SCCLD_REPAIR_ORDER_EDIT = [
  "First-come, first-served, one item at a time. This is a popular program; please be prepared to wait, as some repairs can take time.",
  "Volunteers handle one item at a time on a first-come, first-served basis. Some repairs take time, so be prepared to wait.",
];
const SCCLD_WORKSHOP_EDITS = [
  // Prose normalization can also rehyphenate previously reviewed sentences.
  [
    /(?:This program is first-come, first-served, while supplies last\. No registration required[.!]|Participation is first-come, first-served while supplies last\. No registration is required\.)/g,
    "Participation is first come, first served while supplies last. No registration is required.",
  ],
  ["Admission is first-come, first-served.", "Admission is first come, first served."],
  [
    "All supplies will be provided. Registration is not necessary. Seating will be determined on a first-come, first-served basis. No seat-saving will be allowed.",
    "All supplies are provided. No registration is needed. Seating is first come, first served. You can't save seats.",
  ],
  ["Seating is first-come, first-served. You can't save seats.", "Seating is first come, first served. You can't save seats."],
];

const SCCLD_LOS_ALTOS_STORYTIME_TICKET_EDIT = [
  "Due to limited space, we will begin handing out free tickets starting at 10 a.m. We look forward to seeing you there!",
  "Space is limited. The library begins handing out free tickets at 10 a.m.",
];

// Only remove the first mention of the meeting frequency when the schedule repeats it.
const SCCLD_TWEEN_SCHEDULE =
  "Use the listed contact details to register or ask about Dungeons and Dragons sessions for tweens. The group meets every other week from ";
const SCCLD_TWEEN_SCHEDULE_COPY =
  "Use the listed contact details to register or ask about the tween sessions. The group meets every other week from ";

const SCCLD_OPEN_MIC_EDITS = [
  [
    "Here is your opportunity to share your musical talents in a safe, inviting community of players of all levels and ages 13+.",
    "Share your musical talents in a safe, welcoming setting. Musicians ages 13 and up can perform at any skill level.",
  ],
  [
    /Bring your guitar, ukulele, voice, or (?:any fun instruments you have been practicing to perform in an open mic setting|any other instrument you've been practicing)\./g,
    "You can sing or play guitar, ukulele, or another instrument you've been practicing.",
  ],
];

// The book publishers confirm the spelling of the authors' names.
// https://www.harperreach.com/products/the-borrowed-life-of-frederick-fife-anna-johnston-9780008848682/
// https://www.penguinrandomhouse.com/books/603656/drive-your-plow-over-the-bones-of-the-dead-by-olga-tokarczuk-translated-by-antonia-lloyd-jones/9780525541332/
const PALO_ALTO_FREDERICK_FIFE_AUTHOR_EDIT = [
  /\b(The Borrowed Life of Frederick Fife by Anna) Johnson\b/g,
  "$1 Johnston",
];
const PALO_ALTO_DRIVE_YOUR_PLOW_EDIT = [
  /\bDrive Your Plow Over the Bones(?: of the Dead)? by Olga (?:Togarczuk|Tokarczuk)\b/g,
  "Drive Your Plow Over the Bones of the Dead by Olga Tokarczuk",
];

const PALO_ALTO_GRAPHIC_NOVEL_BLURB = "Readers ages $1 and up meet monthly to discuss a graphic novel the group chooses.";

// Palo Alto City Library credits the host as Matthew TW Huang.
// https://paloalto.bibliocommons.com/events/6a397278c7d3cd5800621210
const PALO_ALTO_PHOTOGRAPHY_NAME_EDIT = [/\bMatthew Tw Huang\b/g, "Matthew TW Huang"];

// Both the source and the earlier punctuated listing use the same weekday pairs.
const CANTOR_HOURS_RANGE = /(\d{1,2}(?::\d{2})? [AP]M)–(\d{1,2}(?::\d{2})? [AP]M)/.source;
const CANTOR_HOURS = new RegExp(
  `Museum hours: Mon & Fri: ${CANTOR_HOURS_RANGE};? Thurs: ${CANTOR_HOURS_RANGE};? ` +
    `Sat & Sun: ${CANTOR_HOURS_RANGE}\\.? (?:CLOSED|Closed): Tues and Wed\\.`,
  "g",
);

const ALICE_STORY_INTRO = "Seven-time Emmy Award winner Mark Saltzman wrote this coming-of-age story about Alice Liddell and Prince Leopold. " +
  "Liddell inspired Lewis Carroll's classic tale, and Leopold was Queen Victoria's youngest son.";

// https://www.scu.edu/missionchurch/
const SCU_MISSION_NAME_EDIT = [/\bMission Santa Clara de Asis\b/g, "Mission Santa Clara de Asís"];

// https://www.sanjose.org/theaters/events/come-away
// https://southbaymt.com/shows/ticket-sales/come-from-away/
const COME_FROM_AWAY_NAME_EDIT = [/\bCome from Away\b/g, "Come From Away"];

// Both the original listing and the retained wording include the period in a.m. or p.m.
const MUSICOMEDY_DESCRIPTION = "South Bay Musical Theatre presents a concert of comic songs at $1 " +
  "The show's creator and director, Brad Handshy, also created the company's \"Broadway By The Decade\" series.";

const PALO_ALTO_MACHINE_AVAILABILITY = "Use of machines will be on a first-come, first-served basis due to limited supply.";
const PALO_ALTO_DROP_IN_TECH_PREP_EDITS = [
  [
    "Help is given on a first-come, first-served basis. Please bring any devices you use, make sure they are charged, and have your necessary passwords. We look forward to helping you.",
    "Help is first come, first served. Bring your charged devices and have any passwords you'll need.",
  ],
  ["Help is first-come, first-served. Bring your charged devices", "Help is first come, first served. Bring your charged devices"],
];

// A retained listing can still have the old note when verification appends
// the revised one. Collapse only exact repeats, keeping booking updates.
function appendedNoteEdits(original, reviewed) {
  return [
    [original, reviewed],
    [` ${reviewed}`, (match, offset, note) => note.slice(0, offset).includes(reviewed) ? "" : match],
  ];
}

const EDITS = {
  "The Tech Interactive": {
    title: [
      ["Lasers: Kpop Demon Hunters", "Lasers: K-Pop Demon Hunters"],
    ],
    description: [
      [
        /^A laser show at The Tech Interactive featuring music from K-Pop Demon Hunters\./g,
        "This laser show at The Tech Interactive features music from K-Pop Demon Hunters.",
      ],
      [
        "Then they explore properties of density and use them to blow up a balloon without breath and make their own lava lamp.",
        "Then they explore density. They inflate a balloon without blowing into it and make their own lava lamp.",
      ],
      [
        "Finally, Brownies will learn how science can be used to make toys and make their very own silly putty!",
        "Finally, Brownies learn how science can be used to make toys. They also make their own silly putty.",
      ],
      [
        "Next, they learn about & practice codes and fingerprinting.",
        "Next, they learn how codes and fingerprinting work, then practice using codes and taking fingerprints.",
      ],
      ["Don't just dream of a winter wonderland, create your own.", "Don't just dream of a winter wonderland. Create your own."],
      [
        "Join us for the return of Polar Play Days at The Tech Interactive, where we're ready to chill out and have some STEM-tastic fun! Get ready to slip and slide your way into the coolest winter event around.",
        "Try hands-on winter-themed STEM activities at The Tech Interactive during Polar Play Days.",
      ],
      ["hands-on winter-themed STEM activities", "hands-on, winter-themed STEM activities"],
      [
        "Get excited for a mini-party of awesome crafts and tasty snacks… because we're excited to treat you! The Mini Member Holiday Party will feature a members-only Cookie Cutters workshop in an exclusive Members' Lounge, plus snacks, drinks, and surprise bonus activities… all in a winter wonderland of refreshments and relaxation. See you there!",
        "Celebrate the holidays with crafts, snacks, drinks, and surprise activities. The party includes a members-only Cookie Cutters workshop in the Members' Lounge.",
      ],
      [
        /Price: (\$\d+(?:\.\d{2})?) members, (\$\d+(?:\.\d{2})?) non-members General Admission not included, but required for entry\. Workshop ticket required for anyone entering\./gi,
        "Workshop tickets cost $1 for members and $2 for nonmembers. Each attendee needs a workshop ticket and separate museum admission.",
      ],
      ["will receive the badge and Tech fun patch at the end of the session.", "will receive the badge and a Tech fun patch at the end of the session."],
      ["a bite-sized culinary adventure, in sphere form!", "a bite-sized culinary adventure in sphere form!"],
      [/\bImax\b/g, "IMAX"],
      ["share the one of a kind experience", "share the one-of-a-kind experience"],
      ["Juniors begin by animating their own artwork, then learning about video game design.", "Juniors begin by animating their own artwork, then learn about video game design."],
      ["images & glasses, and experiment with sound.", "images and glasses and experiment with sound."],
      [
        'Juniors and Cadettes will begin by practicing the art of forensic drawing by sketching a "suspect" as described by a "key witness."',
        'Juniors and Cadettes practice forensic drawing by sketching a "suspect" from a key witness\'s description.',
      ],
      [
        "Daisies will have the opportunity to design and build their own simple roller coaster cart, construct a model of their own roller coaster, and test their creation.",
        "Daisies design and build a simple roller coaster cart, then build and test a model roller coaster.",
      ],
      [
        "Vibrant animations and gorgeous abstracts dance above your heads, as the music takes you away from the hustle and bustle.",
        "Colorful animations and abstract patterns dance overhead in time with the music.",
      ],
      [
        'Return to Panem for the 50th Hunger Games! In "The Hunger Games: Sunrise on the Reaping," young Haymitch Abernathy faces a deadly fight for survival as the Capitol doubles the number of tributes. Experience the action, suspense, and rebellion on the largest dome screen in the Bay Area in our IMAX Dome Theater, featuring stunning visuals and powerful sound.',
        "Young Haymitch Abernathy fights to survive the 50th Hunger Games in Panem as the Capitol doubles the number of tributes. See the film at The Tech Interactive's IMAX Dome Theater, home to the Bay Area's largest dome screen.",
      ],
      [
        "Don't just dream of a winter wonderland. Create your own. Bring a little snow to San Jose with this hands-on holiday " +
          "workshop! Combine chemistry and creativity to design your very own winter wonderland in a jar. Build a miniature snowy scene, " +
          "add your own frosty finishing touches, and discover the science behind the swirling snow. Best of all, you'll take home a " +
          "one-of-a-kind snow globe to enjoy all season long!",
        "Make a snow globe to take home at this holiday workshop in San Jose. Combine chemistry and art as you build a miniature " +
          "winter scene in a jar, add your own finishing touches, and learn what makes the snow swirl.",
      ],
      [
        "Juniors will explore the role of DNA in forensics — what it is, what it does, and how it helps solve crimes. They then get " +
          "to perform an experiment to extract real DNA, and finally use what they have learnt to identify someone from ancient DNA!",
        "Juniors explore what DNA is, what it does, and how it helps solve crimes. They extract DNA in an experiment, then use what " +
          "they've learned to identify someone from ancient DNA.",
      ],
    ],
    blurb: [
      [
        "Make pepper dance with electricity, then use pantry items as a kitchen chemist in this Brownies Home Scientist program.",
        "In the Home Scientist program, Brownies make pepper dance with electricity and try kitchen chemistry with pantry staples.",
      ],
      [
        "Animate your own artwork, learn about video game design, and build roller coaster prototypes in this Juniors Amusement Innovator program.",
        "In the Amusement Innovator program, Juniors animate their artwork, learn about video game design, and build roller coaster prototypes.",
      ],
      [
        "Design and build a simple roller coaster cart, construct a model coaster, and test it in this Daisies badge program.",
        "In this badge program, Daisies design and build a simple roller coaster cart, then build and test a model coaster.",
      ],
      [
        "Try hands-on winter-themed STEM activities at The Tech Interactive during Polar Play Days, a returning cold-weather event.",
        "Polar Play Days returns to The Tech Interactive with hands-on, winter-themed STEM activities.",
      ],
      [
        "Try hands-on, winter-themed STEM activities built around cold-weather science, with experiments you can touch and test yourself.",
        "Explore cold-weather science through hands-on experiments and other winter-themed STEM activities.",
      ],
      [
        "Sketch a \"suspect\" from a key witness's description, then practice forensic drawing, codes, and fingerprinting as a Junior or Cadette Girl Scout.",
        "Sketch a \"suspect\" from a key witness's description. Then use codes and take fingerprints in this workshop for Junior and Cadette Girl Scouts.",
      ],
      [
        "Taste a bite-sized, sphere-shaped take on holiday feast leftovers at a hands-on food science session built for friends and family.",
        "Use molecular gastronomy to turn holiday-inspired flavors into bite-sized spheres in a hands-on workshop for friends and family.",
      ],
      [
        "Watch The Hunger Games: Sunrise on the Reaping, following young Haymitch Abernathy in the 50th Hunger Games.",
        'Follow young Haymitch Abernathy through the 50th Hunger Games in "The Hunger Games: Sunrise on the Reaping."',
      ],
      [
        "Make your own snow globe at a hands-on holiday workshop that mixes chemistry and creativity to build a winter scene in a jar.",
        "Build a winter scene in a jar and learn what makes the snow swirl inside your handmade snow globe.",
      ],
    ],
  },
  "SC County Fire Dept": {
    blurb: [
      [
        "Learn hands-only CPR and how to use an AED in a Santa Clara County Fire Department community safety class; registration is required.",
        "Learn hands-only CPR and how to use an AED in this Santa Clara County Fire Department class. Registration is required.",
      ],
    ],
    description: [
      [
        "Santa Clara County Fire Department community safety program. Registration required.",
        "The Santa Clara County Fire Department offers this community safety program. Registration is required.",
      ],
      [
        "Evening classes: January 25 and 27, February 1 and 3, 6–9 PM. Skills day: February 6, 8 AM–12:30 PM.",
        "Evening classes are on January 25, January 27, February 1, and February 3. All four run from 6 to 9 PM. Skills day is February 6 from 8 AM to 12:30 PM.",
      ],
    ],
    title: [
      // The organizer's title clips "Hills"; its venue and address spell it out.
      [/^(Community Emergency Response Team \(CERT\) Academy - Spring \d{4} Los Altos) Hi$/g, "$1 Hills"],
      [/^(Community Emergency Response Team \(CERT\) Academy) *- *Spring (\d{4}) LosAltosHills$/g, "$1 - Spring $2 Los Altos Hills"],
    ],
  },
  "Guadalupe River Park Conservancy": {
    title: [
      ["Grpc x YogaSix", "GRPC x YogaSix"],
    ],
    attendanceNote: [
      [
        /Meet at (Historic Orchard|Rose Garden Shed); see the organizer's registration form for the meeting map\./g,
        "Meet at the $1. The organizer's registration form has a map of the meeting point.",
      ],
    ],
    description: [
      ["Our first program launches August 6, 2026 2026 Dates are as follows:", "Our first program launches August 6, 2026. The 2026 dates are as follows:"],
      ["the Spring St. Cul de sac", "the Spring St. cul-de-sac"],
      [" (Google Maps directions here; see red pin on map below.) ", " "],
      [
        /If the weather is good, we clean the park until approximately (\d{1,2}:\d{2} [ap]\.m\.)(?:,|;) unhoused neighbors receive stipends, (?:and )?then everyone enjoys a vibrant and growing community resource fair until ~(\d{1,2}:\d{2} [ap]\.m\.)/g,
        "Weather permitting, we clean the park until about $1 Unhoused neighbors receive stipends. The community resource fair follows and runs until about $2",
      ],
      ["9:00 AM - 10:00 AM Zumba 10:15 AM - 11:15 AM Yoga", "9:00 AM - 10:00 AM: Zumba; 10:15 AM - 11:15 AM: Yoga"],
      ["In the 1930s and '40s almost", "In the 1930s and '40s, almost"],
      ["Historic Orchard including: - tree planting and pruning- disease diagnosis and treatment- sun scald prevention painting- sheet mulching- experimenting with different types of irrigation or ground cover- grafting for improved pollination Chaperones", "Historic Orchard with activities including tree planting and pruning; disease diagnosis and treatment; sun scald prevention painting; sheet mulching; experimenting with different types of irrigation or ground cover; and grafting for improved pollination. Chaperones"],
      [
        "Help us maintain the River Park's Historic Orchard with activities including tree planting and pruning; disease diagnosis and treatment; sun scald prevention painting; sheet mulching; experimenting with different types of irrigation or ground cover; and grafting for improved pollination.",
        "Help maintain the River Park's Historic Orchard. Volunteers plant and prune trees, diagnose and treat disease, paint trees to prevent sunscald, and lay sheet mulch. They also try different types of irrigation or ground cover and graft trees to improve pollination.",
      ],
      ["Tasks include weeding, deadheading/pruning, and seasonal planting.", "Tasks include weeding, deadheading, pruning, and seasonal planting."],
      ["We suggest bringing: - A full water bottle - Thick work gloves Chaperones", "We suggest bringing a full water bottle and thick work gloves. Chaperones"],
      ["We suggest bringing: A full water bottle Thick work gloves Chaperones", "We suggest bringing a full water bottle and thick work gloves. Chaperones"],
      ["UC Master Gardener–certified Horticulturist!", "UC Master Gardener–certified horticulturist!"],
      ["Address for Parking:", "Address for parking:"],
      ["Address for parking: 438 Coleman Ave. Jose, CA 95110", "Address for parking: 438 Coleman Ave., San Jose, CA 95110"],
      ["95110 Meeting Location:", "95110; Meeting location:"],
      ["(Refer to registration form for map) Time:", "(refer to the registration form for a map); Time:"],
      [/\b(AM|PM) Recurring Dates:/g, "$1; Recurring dates:"],
      [
        "Help us revitalize the largest public rose collection in the Western Hemisphere! Tasks include weeding, deadheading, pruning, and seasonal planting.",
        "Help revitalize the largest public rose collection in the Western Hemisphere by weeding, deadheading, pruning, and planting seasonally.",
      ],
      [
        /Address for parking: ([^;]+); Meeting location: (Historic Orchard|Rose Garden Shed) \(refer to the registration form for a map\); Time: (\d{1,2}:\d{2} [AP]M) - (\d{1,2}:\d{2} [AP]M); Recurring dates: Every (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)(?:\.|(?=$| [A-Z]))/g,
        "Park at $1, and meet at the $2. See the registration form for a map. The group meets every $5 from $3 to $4.",
      ],
      [
        /in Guadalupe Gardens just north of the Spring St\. [Cc]ul-de-sac off Coleman Avenue across from Target\./g,
        "in Guadalupe Gardens. The meeting point is just north of the Spring Street cul-de-sac off Coleman Avenue, across from Target.",
      ],
    ],
    blurb: [
      ["on Wednday mornings", "on Wednesday mornings"],
    ],
  },
  "San Jose Public Library": {
    title: [
      ["Cancer Awareness // Respira, Relájate y Renueva", "Cancer Awareness / Respira, Relájate y Renueva"],
      [/^Game on at the Library$/g, "Game On at the Library"],
      [/^Grab and Go STEM Kit: Hovercraft$/g, "Grab-and-Go STEM Kit: Hovercraft"],
      [/^Adaptive Activities - Let's Play Bingo$/g, "Adaptive Activities: Let's Play Bingo"],
      [/^STEAM Sunday: 3D Printed Model Building$/g, "STEAM Sunday: 3D-Printed Model Building"],
      [/^One-on-One Computer Help with our Tech Mentor$/g, "One-on-One Computer Help with Our Tech Mentor"],
      [/^1 on 1 Tech Assistance(?= |$)/g, "1-on-1 Tech Assistance"],
      [
        /^Everyone Can Code: Sphero Bolt Robot with Sphero Edu app$/g,
        "Everyone Can Code: Sphero Bolt Robot with Sphero Edu App",
      ],
      [
        "Wacky Wednesdays: Bookworms and Caterpillars craft",
        "Wacky Wednesdays: Bookworms and Caterpillars Craft",
      ],
      [/^Fun with Micro: ?bit and MicroBlocks$/gi, "Fun with micro:bit and MicroBlocks"],
      [/^Code for the Holidays with micro: bits$/g, "Code for the Holidays with micro:bits"],
      [
        /^One-On-One Tech Help$/g,
        "One-on-One Tech Help",
      ],
      [
        /^One on One Tech Mentor & Computer Help$/g,
        "One-on-One Tech Mentor & Computer Help",
      ],
      [/^Digital Skills: One-On-One Help$/g, "Digital Skills: One-on-One Help"],
      [/^Digital Skills: One-On-One Tech Help for Seniors$/g, "Digital Skills: One-on-One Tech Help for Seniors"],
      [/^Asistencia para Búsqueda de Trabajo$/g, "Asistencia para la búsqueda de trabajo"],
      [/^ESL Class for beginners(?= \(Level )/g, "ESL Class for Beginners"],
      [/^Sounds of South Asia: an Exhibit$/gi, "Sounds of South Asia: An Exhibit"],
      [/^Santa Storytime and craft$/gi, "Santa Storytime and Craft"],
      [/^Wacky Wednesdays: Train craft$/gi, "Wacky Wednesdays: Train Craft"],
      [/^Pok[eé]mon TCG \(Trading Card Game\)$/gi, "Pokémon TCG (Trading Card Game)"],
      // The library's full bilingual title ends in “Anh-Việt và Thủ công”.
      [
        /^Music and Movement in Vietnamese and English(?: and Craft|, Plus a Craft) \/ Múa Hát Song Ngữ Anh(?:-Việt và Thủ công)?$/g,
        "Music and Movement in Vietnamese and English, Plus a Craft / Múa Hát Song Ngữ Anh-Việt và Thủ công",
      ],
      ["Storytime and Parol lantern making", "Storytime and Parol Lantern Making"],
      [/^Storytime with Aac$/g, "Storytime with AAC"],
      [/^OneInMath: Math Program for K-3rd$/g, "OneInMath: Math Program for K-3"],
      [/^OneInMath: Math Program for K 3$/g, "OneInMath: Math Program for K-3"],
      ["First Thursday Robotics with Bellarmine Ftc", "First Thursday Robotics with Bellarmine FTC"],
      ["Bilingual Family Storytime/ Hora de Cuentos", "Bilingual Family Storytime / Hora de Cuentos"],
      [/^Music and Movement with Stay&Play$/g, "Music and Movement with Stay & Play"],
      [/^Asistencia (?:de búsqueda de trabajo y crear resumen|para buscar trabajo y crear un resumen) \(currículum\)$/g, "Asistencia para buscar trabajo y crear un currículum"],
      [/^Tech Mentor: One on One Computer Help$/g, "Tech Mentor: One-on-One Computer Help"],
      [/^One on One Tech Mentor(?=$| \/ )/g, "One-on-One Tech Mentor"],
      [/^1 on 1 Tech Assistance$/g, "1-on-1 Tech Assistance"],
      [/^Kickoff Winter Reading with Santa!$/g, "Kick Off Winter Reading with Santa!"],
      [/^Lego Club$/g, "LEGO Club"],
      [/^One-On-One Reading Coach for Kids$/g, "One-on-One Reading Coach for Kids"],
      ["Drop In for TinkerCad 3D Printing", "Drop In for Tinkercad 3D Printing"],
      ["TinkerCAD Workshop for Kids", "Tinkercad Workshop for Kids"],
      ["3D Printing and TinkerCAD Workshop", "3D Printing and Tinkercad Workshop"],
      ["Lego Club!", "LEGO Club!"],
      [/^Lego Engineering$/g, "LEGO Engineering"],
      ["Friday Fun: Legos Fun", "Friday Fun: LEGO Fun"],
      ["Environmental Conversations / Platicas del Medioambiente", "Environmental Conversations / Pláticas del Medioambiente"],
      ["Sabor al Exito- Pagos digitales", "Sabor al Éxito - Pagos digitales"],
      ["Clases de inglés para Hispanos - Nivel 1", "Clases de inglés para hispanos - Nivel 1"],
      // The library's occurrence page spells the partner's name ICAN.
      ["Vietnamese Storytime with Ican", "Vietnamese Storytime with ICAN"],
      ["(ELL) for Low-Intermediate/Inglés Para Intermedio Bajo (ELL)", "(ELL) for Low-Intermediate / Inglés de nivel intermedio bajo (ELL)"],
      [
        /^English Language Learner \(ELL\) for Low-Intermediate \/ Inglés de nivel intermedio bajo \(ELL\)$/g,
        "Low-Intermediate English (ELL) / Inglés de nivel intermedio bajo (ELL)",
      ],
      [/^Explore AI Together! \(Grades (\d+)-(\d+)\)$/g, "Explore AI Together! (Grades $1–$2)"],
      ["One-On-One Tech Help (English or Tiếng Việt)", "One-on-One Tech Help (English or Tiếng Việt)"],
      ["Wacky Wednesdays: Coffee Filter Turkey craft", "Wacky Wednesdays: Coffee Filter Turkey Craft"],
      [/^Cambrian Pokemon Club$/g, "Cambrian Pokémon Club"],
      [/^Bingo for adults and seniors$/g, "Bingo for Adults and Seniors"],
      [/^Friends of the Alum Rock Library Booksale$/g, "Friends of the Alum Rock Library Book Sale"],
      [/^Holiday Wrapping at Evergreen with TeensReach$/g, "Holiday Wrapping at Evergreen with Teens Reach"],
      [/^Family Movie Club: Polar Express$/g, "Family Movie Club: The Polar Express"],
      [/^Everyone Can Create: Beginning Stop Motion Animation$/g, "Everyone Can Create: Beginning Stop-Motion Animation"],
      [/^Everyone Can Code: Sphero Robots Basics with Edu App$/gi, "Everyone Can Code: Sphero Robot Basics with the Edu App"],
      [/^Wacky Wednesdays: Polar Bear craft$/gi, "Wacky Wednesdays: Polar Bear Craft"],
    ],
    attendanceNote: [
      ["Drop-ins subject to availability.", "Drop-ins are subject to availability."],
      SJPL_EDENVALE_CAPACITY_EDIT,
      SJPL_FRONT_DESK_TICKET_EDIT,
      ...appendedNoteEdits(
        "Appointments are optional. Walk-ins may start between 3 and 4:30 PM if space is available.",
        "Appointments are optional. Walk-ins are welcome between 3 and 4:30 PM if space is available.",
      ),
      ...SJPL_TECH_APPOINTMENT_EDITS,
      SJPL_STORYTIME_CAREGIVER_EDIT,
      SJPL_TUTORING_AVAILABILITY_EDIT,
      SJPL_SESSION_ORDER_EDIT,
      ["Space is limited to the first five volunteers.", "Only the first five volunteers can take part."],
      [
        /\b(?:The event is|This event will be) limited to the first five participants(?: only)?\./g,
        "Only the first five people can take part.",
      ],
      [
        /Must arrive by (\d{1,2}:\d{2} [ap]\.m\.) to sign[ -]in at the Information Desk\. Must sign a waiver form provided \(parents must sign for those under the age of 18\)\./g,
        "Arrive by $1 to sign in at the information desk. Sign the provided waiver. A parent must sign for anyone under 18.",
      ],
      SJPL_CHILD_TICKET_EDIT,
      SJPL_COMMUNITY_ROOM_SEATING_EDIT,
      ...SJPL_STORYTIME_TICKET_EDITS,
      ...SJPL_MUSIC_SESSION_EDITS,
      SJPL_BEDAZZLING_EDIT,
      SJPL_DESK_PICKUP_EDIT,
      SJPL_PICKLING_EDIT,
      SJPL_DROP_IN_HELP_EDIT,
      [
        "Tell Staff & Fill Out a Raffle Ticket: Each time you find the Elf, let the staff member at the Information Desk know " +
          "and complete a ticket entry for a chance to win a wonderful prize!",
        "Each time you find the elf, tell a staff member at the information desk and fill out a raffle ticket for a chance to win a prize.",
      ],
      SJPL_STORYTIME_SECOND_SESSION_EDIT,
      SJPL_STORYTIME_OVERFLOW_EDIT,
      SJPL_STORYTIME_OVERFLOW_SEATING_EDIT,
      SJPL_CAPACITY_COUNT_EDIT,
      ...SJPL_STORYTIME_ADMISSION_EDITS,
      [
        /Please email (\S+@\S+) to receive the Zoom invite\. Registration is accepted on an ongoing basis as Zoom limits allow\./g,
        "Email $1 for a Zoom invitation. Registration stays open as long as space is available on Zoom.",
      ],
      SJPL_COLLEGE_CAPACITY_EDIT,
      [
        /^· All participants will need a storytime ticket\. Tickets are limited and available at the Information Desk (\d+) minutes before the program\./g,
        "All participants need a storytime ticket. The library hands out a limited number at the information desk $1 minutes before the program.",
      ],
      [
        "Tickets available at the desk 30 minutes before the program starts. All individuals (of any age) attending need a ticket and must be present to receive their ticket. " + SJPL_STORYTIME_TICKET_COPY,
        SJPL_STORYTIME_TICKET_COPY + " Everyone needs a ticket and must be present to get one.",
      ],
      [
        /\bTickets available at the desk 30 minutes before the program starts\. All individuals \(of any age\) attending need a ticket and must be present to receive their ticket\.$/g,
        SJPL_DESK_TICKET_COPY,
      ],
      SJPL_HAPPY_BIRDS_TICKET_EDIT,
      [
        "Free! Space is limited - tickets will be available at the desk 30 minutes in advance of the program. All individuals attending must be present to receive their ticket.",
        "Admission is free, and space is limited. Tickets are available at the desk 30 minutes before the program. Everyone attending must be present to get a ticket.",
      ],
      ["Tickets and participation Free.", "Tickets and participation are free."],
      SJPL_TICKETS_AND_PARTICIPATION_EDIT,
      ["on a first come, first basis.", "on a first-come, first-served basis."],
      SJPL_FIRST_COME_MATERIALS_EDIT,
      // Attendance excerpts are extracted before description repairs run.
      // Keep the reviewed grammar here as well, without restoring old limits.
      ["first-come, first-served; capacities limited.", "first-come, first-served; capacity is limited."],
      ["THIS IS First-come, first-served BASIS.", "Admission is on a first-come, first-served basis."],
      ["For Teens and Adults, space limited to", "This workshop is for teens and adults. Space is limited to"],
      [/Free, Tickets to Participate at Info Desk at (\d{1,2}(?::\d{2})? [AP]M)(?=$| [A-Z])/g, "Free. Tickets to participate are available at the information desk at $1."],
      ["and participant must be present to get a ticket.", "and participants must be present to get a ticket."],
      ["Supplies are provided by the nonprofit group, there is no cost to attend.", "Supplies are provided by the nonprofit group; there is no cost to attend."],
      ["One ticket per participant, helpers/spectators do not", "One ticket per participant; helpers/spectators do not"],
      ["BY APPOINTMENT ONLY One appointment per week per person.", "By appointment only. One appointment per week per person."],
      [
        "BY APPOINTMENT ONLY Please call the branch or email staff to schedule an appointment.",
        "By appointment only. Call the branch or email staff to book a time.",
      ],
      [/^BY APPOINTMENT ONLY$/g, "By appointment only."],
      ["15 minutes. (A little longer session may", "15 minutes. (A slightly longer session may"],
      ...SJPL_READING_SESSION_EDITS,
      ["Availability of Reading Buddies is on a first-come, first-served basis.", "Sessions are available on a first-come, first-served basis."],
      ["Drop ins permitted but priority is given", "Drop-ins are permitted, but priority is given"],
      [
        "Please register online or ask for assistance by calling/visiting our Information Desk.",
        SJPL_ONLINE_SIGNUP_COPY,
      ],
      [/For questions, please call \(408\) 808-3040 or send an email to ab\.sjpl@sjlibrary\.org(?=$| [A-Z])/g, "$&."],
      [/^Walk-ins may be accepted on the day of the event, though space is not guaranteed(?=$| [A-Z])/g, "$&."],
      [
        "De martes a sábado. Por cita únicamente. Por favor contactar a Marlene Sanchez por correo, marlene.sanchez@sjlibrary.org o teléfono, 408.808.3033 para agendar su cita.",
        "De martes a sábado, solo con cita previa. Para agendar su cita, comuníquese con Marlene Sanchez por correo electrónico (marlene.sanchez@sjlibrary.org) o por teléfono (408.808.3033).",
      ],
    ],
    description: [
      SJPL_EDENVALE_CAPACITY_EDIT,
      [
        "Santa will be making a special appearance at the library to hear from all the children visiting. " +
          "Have your Christmas wishes ready to share with him. " +
          "Please note that Santa will need to return to his workshop after his visit. " +
          "Santa will try to accommodate as many as possible while listening attentively to each child.",
        "Santa is coming to the library to hear children's Christmas wishes. " +
          "He'll listen to as many children as he can before returning to his workshop.",
      ],
      SJPL_DESK_PICKUP_EDIT,
      SJPL_PICKLING_EDIT,
      SJPL_DROP_IN_HELP_EDIT,
      [/This free event is for ages (\d+) years and older\./g, "This free event is for ages $1 and up."],
      [
        "Get ready to celebrate Christmas by attending our Christmas storytime at the library. " +
          "Children can immerse themselves in Christmas stories and festive fun. " +
          "Storytime is designed to accommodate a mix of ages and invites the entire family to participate in early literacy activities such as stories, songs, rhymes, fingerplays, and movement activities. " +
          "Storytime is a fun and interactive experience for the whole family that promotes the joys of reading and learning for all ages. " +
          "This program is geared for children of all ages and their parents/caregivers!",
        "Celebrate Christmas at the library with stories, songs, rhymes, fingerplays, and movement that build early literacy skills. " +
          "Children of all ages are welcome with their parents or caregivers.",
      ],
      [
        "Staff/volunteers are not responsible for lost/stolen items. Items left unattended will be placed in Lost & Found, " +
          "and if not claimed before closing, these items will not be accessible until the next business day during open hours.",
        "Staff and volunteers are not responsible for lost or stolen items. The library puts unattended items in the lost and found. " +
          "If you don't claim them by closing, you can pick them up during open hours on the next business day.",
      ],
      [
        "Buddy, Hillview Branch Library's very own special elf, is back this year! Find Buddy for a chance to win a prize! " +
          "How to Play: Find Buddy: Search for Buddy, the Elf on the Bookshelf, in the library anytime from ",
        "Buddy the elf is back at Hillview Branch Library. Look for him any time ",
      ],
      [
        "Tell Staff & Fill Out a Raffle Ticket: Each time you find the Elf, let the staff member at the Information Desk know " +
          "and complete a ticket entry for a chance to win a wonderful prize! Repeat: Come back the next day, find him in a different spot, and increase your chances of winning.",
        "Each time you find Buddy, tell a staff member at the information desk and fill out a raffle ticket. " +
          "Come back the next day to look for him in a new spot and enter again.",
      ],
      [
        /at our special winter holiday event, which is from (\d{1,2}:\d{2} [AP]M) [–-] (\d{1,2}:\d{2} [AP]M)\./g,
        "at our special winter holiday event, which runs from $1 to $2.",
      ],
      [
        "You won't want to miss this event. Not only could you win a prize, but a jolly guy in a red suit will make a special appearance!",
        "A special guest in a red suit will appear at the event.",
      ],
      [
        "If you register & are over 5 minutes late, you may have to wait until the next available staff member or volunteer is available. " +
          "You Must remain in the room with your gifts while they are being wrapped.",
        "If you register and are over 5 minutes late, you may have to wait for the next staff member or volunteer who can help. " +
          "You must remain in the room with your gifts while they are being wrapped.",
      ],
      ["'Tis the season for giving and we're here to help!", "'Tis the season for giving, and we're here to help!"],
      [
        "Walk-ins with fewer than 5 gifts are welcome and will be accommodated as time permits. Registered participants will be given priority.",
        "Walk-ins with fewer than 5 gifts can get help as time permits. Registered participants get priority.",
      ],
      [
        "If you register and are over 5 minutes late, you may have to wait for the next staff member or volunteer who can help.",
        "If you register and arrive more than 5 minutes late, you may have to wait for the next available staff member or volunteer.",
      ],
      ["join Bascom Library Teens Reach in-person every ", "join Bascom Library Teens Reach in person every "],
      [
        "Join us transform classic wooden alphabet blocks, colorful felt, and wooden beads into charming, elf ornament for your tree, mantel, or gift wrapping.",
        "Make a charming elf ornament from classic wooden alphabet blocks, colorful felt, and wooden beads. Use it to decorate your tree, mantel, or a wrapped gift.",
      ],
      [
        "Write a letter to Santa Claus in the North Pole. Special Santa stationery, envelopes, and color your own stamps are available in the Children's Room. Be sure to remember to add Santa's address and a stamp to the envelope of your letter and then put it in the Santa mailbox.",
        "Write a letter to Santa Claus at the North Pole. The Children's Room has Santa stationery, envelopes, and stamps you can color. Write Santa's address on your envelope, add a stamp, and drop it in the Santa mailbox.",
      ],
      [
        "Rescue Readers is a one-hour program for all readers, where participants read to the animals at the SJ Animal Care Adoption Center.",
        "Rescue Readers is a one-hour program open to all readers. Participants read to animals at the SJ Animal Care Adoption Center.",
      ],
      [
        "Depending on attendance, objects may not be available to pick up by the end of the club meeting date.",
        "Depending on attendance, your print may not be ready for pickup on the day of the meeting.",
      ],
      [
        /\b((?:Volunteer Hour every second Friday afternoon|STEAM Club every Friday|the class is scheduled) from \d{1,2}(?::\d{2})?(?: [AP]M)?) *[-–] *(\d{1,2}(?::\d{2})? [AP]M)\b/g,
        "$1 to $2",
      ],
      [
        /\b(la clase está programada de \d{1,2}(?::\d{2})?) *[-–] *(\d{1,2}(?::\d{2})? [ap]\.m\.)/g,
        "$1 a $2",
      ],
      [
        "Volunteers are needed to help with: Book cover cleaning - Use disinfecting wipes to reinvigorate dingy " +
        "books; Children's toys cleanup - Use disinfecting wipes to disinfect children's toys; Material " +
        "inspection - Check books for torn pages, pen marks, etc. Tabletop/windows/grounds cleanup - Help " +
        "reinvigorate our branch by wiping down tabletops, cleaning dusty windows, and picking up litter and " +
        "sweeping outside the library. Details and Requirements: Must be able to commit to the full session; " +
        "Anyone under the age of 15 must volunteer alongside a parent/guardian; No experience or special skills " +
        "necessary.",
        "Volunteers use disinfecting wipes to clean book covers and children's toys. They also check books for torn pages, pen marks, or other damage, " +
        "wipe down tabletops and clean windows. They pick up litter and sweep outside the library. Volunteers must stay for the full session. " +
        "Anyone under 15 must volunteer with a parent or guardian. No experience or special skills are needed.",
      ],
      [
        "They also check books for torn pages, pen marks, or other damage, wipe down tabletops and clean windows. " +
        "They pick up litter and sweep outside the library.",
        "They also check books for torn pages, pen marks, or other damage. " +
        "They wipe down tabletops, clean windows, pick up litter, and sweep outside the library.",
      ],
      SJPL_MOEMS_EDIT,
      [
        "Registration required. To make an appointment, stop by the Vineland Library or call us at 408-808-3000.",
        "Appointments are required. To book one, visit Vineland Library or call 408-808-3000.",
      ],
      [
        "Mini Makers: Jewelry Edition Unleash your creativity",
        "Unleash your creativity",
      ],
      [
        "Mini Creadores: Edición de Joyería ¡Deja volar",
        "Mini Creadores: Edición de Joyería. ¡Deja volar",
      ],
      [
        "Join us for a special winter holiday event and enjoy: Outdoor snow play on our patio; Photo " +
        "opportunities with Santa Claus at 11 a.m. Hey Balloon Lady- Winter Holiday themed face painting; Winter" +
        " themed crafts; Photo station for those wee littles who may not enjoy Santa yet; Resource tables. " +
        "Recommended for ages 0 to 5, families of all ages are welcome.",
        "Play in the snow on the library patio, take a photo with Santa Claus at 11 a.m., and enjoy winter " +
        "crafts and face painting by Hey Balloon Lady. There's a separate photo station for young children who " +
        "aren't ready to meet Santa, plus resource tables. The library recommends the event for ages 0 to 5. " +
        "Families of all ages are welcome.",
      ],
      ["Families of all ages are welcome.", "Family members of all ages are welcome."],
      [
        "To celebrate the Hanukkah season, please come out and join the Almaden Library for a special, festive " +
        "performance of \"The Hanukkah Miracle\" -- a fun puppet show that brings Hanukkah to life!",
        "Celebrate Hanukkah at Almaden Library with \"The Hanukkah Miracle,\" a puppet show that brings the " +
        "holiday to life.",
      ],
      [
        "Prices: 3$ For 1 Book; 10$ for 4 Books; Free Christmas Books w/ Purchase.",
        "Books cost $3 for 1 or $10 for 4. Christmas books are free with a purchase.",
      ],
      [
        "Choose from a large collection of Persian books and media, both donations and discarded library items. " +
          "Proceeds go toward funding library programs, books, and supplies! Come support your local library branch and find new literary treasures for yourself. " +
          "This event is hosted by the Friends of the West Valley Branch Library. Free for all.",
        "Browse a large selection of Persian books and media, including donations and items the library has withdrawn from its collection. " +
          "The Friends of the West Valley Branch Library host the sale. Proceeds support library programs, books, and supplies. Admission is free for everyone.",
      ],
      [/ما شما را به حراج کتاب های فارسی دعوت می کنیم$/gu, "ما شما را به حراج کتاب های فارسی دعوت می کنیم."],
      [
        /Choose from a (large )?collection of slightly used books for all ages and interests\. Come support your local library branch and find new literary treasures for yourself!/g,
        "Browse a $1selection of gently used books for all ages and interests.",
      ],
      ["Proceeds go toward funding library programs and supplies.", "Proceeds support library programs and supplies."],
      [/Hosted by the Friends of the (Alum Rock|Berryessa) Branch Library\./g, "The Friends of the $1 Branch Library host this event."],
      [
        "Children, teens, and their families are invited to play a selection of board games and card games. " +
          "The games included will be a mix of strategy-based games, educational games, and luck-based games. Come together to have fun with friends and family!",
        "Children, teens, and their families can play board and card games with friends. Choose from educational games and games that rely on strategy or luck.",
      ],
      [
        /Note for parents and caregivers: Please join the meeting\(s\) with your child\(ren\) as needed to make sure they are able to use Zoom to participate in the$/g,
        "Parents and caregivers, please join your children as needed to help them use Zoom.",
      ],
      [
        "Lawyers in the Library program connects you with an attorney for a Free 20 minute legal advice. " +
        "Consultations will only be in English. Registrants can provide their own interpreters as needed. " +
        "Registration required. Make an appointment by using our Online Calendar. Be sure to provide a valid " +
        "email address, phone number, and detailed question. An appointment reminder will be sent to you via the" +
        " provided email.",
        "Lawyers in the Library connects you with an attorney for a free 20-minute consultation. Consultations " +
        "are in English. Registrants can provide their own interpreters as needed. Registration is required. Use" +
        " the online calendar to book an appointment. Provide a valid email address, phone number, and detailed " +
        "question. The library will email you a reminder.",
      ],
      [
        "Please stand by your phone. An attorney gives you a call between 4:00 and 6:00 PM on the appointment " +
        "date. If you miss our call, you will not be able to register again until the next calendar quarter. " +
        "Please Note: You will receive a call from an attorney Anytime during the 4-6 pm program time regardless" +
        " of your specified time; Appointment are only available for registering 30-DAY before the event " +
        "regardless of variant months; Due to high demand, only ONE Appointment is allowed per customer each " +
        "quarter; Appointments will not be available on Nov. 11, Dec. 23 & 30, 2026.",
        "An attorney will call between 4:00 and 6:00 PM on your appointment date. Keep your phone nearby for the full 4–6 PM window, " +
        "even if you selected a specific time. If you miss the call, you can't register again until the next calendar quarter. " +
        "Appointments open 30 days before the event, regardless of the month. Because demand is high, each person may book only one appointment per quarter. " +
        "Appointments will not be available on Nov. 11 or Dec. 23 and 30, 2026.",
      ],
      [
        "Who Are the Lawyers? Attorneys from the Pro Bono Project have generously donated their time to make " +
        "Lawyers in the Library happen. Availabilities are limited. If you could not find an appointment within " +
        "your required timeline, please consider other options listed on this page (sjpl.org/law).",
        "Attorneys from the Pro Bono Project volunteer their time. Appointments are limited. If you can't find " +
        "an appointment in time, see sjpl.org/law for other options.",
      ],
      [
        "December 12th is a repeat of the class taught on December 5th. On December 12th, priority will be given to students who did not attend December 5th.",
        "The December 12 session repeats the December 5 class. On December 12, students who missed the December 5 class have priority.",
      ],
      [
        "Registration closes at 12 PM the day before class. However, if seats are still available, students in grades 4-8 can " +
          "walk in on Saturday if they arrive before 3 PM to sign in.",
        "Advance registration closes at 12 PM the day before class. If seats are still available, students in grades 4–8 can " +
          "walk in and sign in before 3 PM on Saturday.",
      ],
      [
        "Viruses cause many common illnesses, including the COVID-19 global pandemic six years ago.",
        "Viruses cause many common illnesses. One caused the global COVID-19 pandemic six years ago.",
      ],
      SJPL_FRONT_DESK_TICKET_EDIT,
      [
        "Join us for Saturday STEM! Kids will explore a fun STEM activity focused on the theme of the day. " +
          "This week kids will explore how energy transfers, air pressure, and projectile motion work by designing and testing their own confetti cannons!",
        "At Saturday STEM, kids will design and test confetti cannons to explore energy transfer, air pressure, and projectile motion.",
      ],
      [
        /^Do you have (?:a )?pile of clothing you've been meaning to repair, but don't know where to start\?/g,
        "Have clothes to mend and need help getting started?",
      ],
      [
        "Learn clothing alteration and repair basics to adjust your clothes, stuffed animals, and secondhand finds.",
        "Learn basic alteration and repair techniques for clothes, stuffed animals, and secondhand finds.",
      ],
      [
        "Participants can also use their session to read away their fines! Just inform your Reading Buddy (open to youth only).",
        "Youth participants can also read away their library fines during the session. Tell your Reading Buddy if you'd like to take part.",
      ],
      [
        /^Perfect for young teens just starting out their volunteering journey\s*[-–—]\s*come to Rose Garden to get some in-person volunteering experience!/g,
        "Teens who are new to volunteering can get in-person experience at Rose Garden Library.",
      ],
      [
        "creating and building book displays, tidying up spaces, decorating for holidays, maintaining craft materials and supplies, etc. No previous experience is needed, just a desire to help!",
        "creating book displays, tidying up, decorating for holidays, and looking after craft materials and supplies. No experience is needed.",
      ],
      [
        "This event is a Volunteer Away Your Fines event. This is a free event; no prior registration is required.",
        "The session is part of Volunteer Away Your Fines. It's free, and no advance registration is required.",
      ],
      [
        /Note: 2nd Friday of every month is free play with (?:LEGOs|Legos)!/g,
        "The 2nd Friday of each month is for free play with LEGO bricks.",
      ],
      [
        "Participants will have the opportunity to develop their grammar skills, expand their English vocabulary and more. Suggested for high beginner or intermediate English language learners.",
        "Practice English grammar and build your vocabulary. The club is recommended for learners at the high-beginner or intermediate level.",
      ],
      [
        "Learn to create an animated holiday or New Year's card in Keynote by adding text, images, outlines, and motion pathing objects!",
        "Learn to create an animated holiday or New Year's card in Keynote. Add text, images, and outlines, then animate objects along a path.",
      ],
      // https://mhsstemgirls.wixsite.com/mhsstemgirls
      ["Brought to you by MHS STEM Girls.", "Presented by Milpitas High STEMgirls."],
      [
        "Some of the activities will be done in groups at Alviso branch while others may be kits you can work on at the library or take home!",
        "Some activities take place in groups at the Alviso Branch Library. Others may be offered as kits to use at the library or take home.",
      ],
      [
        "After the program, we we invite you to stay and play.",
        "After the program, we invite you to stay and play.",
      ],
      [
        "This program will cap at 25 participants",
        "This program is capped at 25 participants",
      ],
      [
        "Make your own holiday themed Stop-Motion animation with the Stop Motion app on iPad.",
        "Make your own holiday-themed stop-motion animation on an iPad with the Stop Motion app.",
      ],
      [
        "practice their story-telling skills",
        "practice their storytelling skills",
      ],
      [
        "clay, paper and other provided holiday themed items.",
        "clay, paper, and other holiday-themed items provided.",
      ],
      [
        "Supplies are limited, first-come, first-served.",
        "Supplies are limited and available on a first-come, first-served basis.",
      ],
      [
        "December 9 - Bookworms and Caterpillars craft.",
        "On December 9, make a craft featuring bookworms and caterpillars.",
      ],
      ["a student run organization", "a student-run organization"],
      [
        "It can be holiday themed, but not necessarily. Can be a banned book, but not necessarily.",
        "Holiday-themed books and banned books are welcome.",
      ],
      [
        "Join the Pearl Avenue Book Club for a special nostalgic meeting for the holiday season! Look back at what " +
          "informed your love of reading and share it with the group! For December, read your favorite children's " +
          "book and talk about how it affected you.",
        "For its December holiday meeting, the Pearl Avenue Book Club invites you to read your favorite children's " +
          "book and tell the group how it shaped your love of reading.",
      ],
      [
        "What formed your love of reading? The Pearl Avenue Book Club meets monthly",
        "The Pearl Avenue Book Club meets monthly",
      ],
      [
        "Stop by Edenvale Branch at the Information desk to pick up a STEM Kit: Hovercraft. Assemble a hovercraft " +
          "and explore how a hovercraft can glide smoothly. Test this on any smooth, flat surface! This provides an " +
          "opportunity to practice observation and other science investigation skills.",
        "Pick up a hovercraft STEM kit at the Edenvale Branch information desk. Assemble your hovercraft and test " +
          "how it glides on a smooth, flat surface. You'll practice observation and other scientific investigation skills.",
      ],
      [
        "December 2 - The Art of Pixels; December 9 - Robot Petting Zoo; December 16 - Gingerbread Architecture; " +
          "December 23 & 30 - Canceled for Winter Break. Appropriate for ages 8 to 12.",
        "The Art of Pixels is on December 2, Robot Petting Zoo is on December 9, and Gingerbread Architecture is on " +
          "December 16. There are no sessions on December 23 or 30 because of winter break. The activities are " +
          "suitable for ages 8 to 12.",
      ],
      [
        "Let's get into the holiday spirit! Adults want to have fun too! Join us at the Berryessa Library to create some winter holiday crafts.",
        "Adults can make winter holiday crafts at Berryessa Library.",
      ],
      [
        "We will provide samples, and basic directions, but you will be welcome to create your own craft items with the supplies available, while they last.",
        "The library provides samples and basic instructions. You can make your own crafts while supplies last.",
      ],
      [
        "We encourage attendees to bring their go-to holiday recipe(s) to share with others. We will have paper and pens available to make copies.",
        "If you'd like, bring favorite holiday recipes to share. The library provides paper and pens for making copies.",
      ],
      [
        "Need ideas on tech security? Questions about accessing SJPL e-resources?",
        "Have questions about tech security or accessing SJPL's online resources?",
      ],
      [
        "There will be a chance to practice this meditation technique during the workshop.",
        "You'll have a chance to practice a meditation technique during the workshop.",
      ],
      [
        "The theme of all four classes in December is Christmas/Winter!",
        "All four December classes have a Christmas and winter theme.",
      ],
      [
        "create their own Christmas and winter-themed props and characters for their movie",
        "create their own props and characters with Christmas and winter themes for their movie",
      ],
      [
        "The librarian will also be there to answer any questions, recommend books, and talk to families! Free, with limited capacity. San José Public Library Storytimes are in alignment with the City's Education and Digital Literacy Initiative.",
        "Families can ask the librarian questions, get book recommendations, or stay to chat. Free, with limited capacity. San José Public Library storytimes align with the city's Education and Digital Literacy Initiative.",
      ],
      [
        "Learn the basics of 3D printing as well as see a 3D printer in action!",
        "Learn the basics of 3D printing and see a 3D printer in action.",
      ],
      [
        "Our expert staff person will show you some examples of 3D prints, explain how to design a 3D project in the machine's splicing software, and can answer your questions.",
        "A staff expert will show you examples of 3D prints, explain how to prepare a 3D project in the printer's slicing software, and answer your questions.",
      ],
      [
        "Celebrate the magic of the season! Get ready for a flurry of fun with this merry North Pole lineup: Letters to the " +
          "North Pole: Send your holiday wishes straight to Santa's mailbox. Festive Crafts: Create a keepsake to brighten " +
          "your holiday. Gifts from Santa's Workshop: Book giveaways and more delightful surprises. Holiday Treats: Savor " +
          "seasonal snacks to warm your heart. Winter Wonderland Photo Op: Pose with our Winter Wonderland display and jolly, " +
          "inflatable friends. More Details: Suggested Age Range: Perfect for children aged 0 to 10 years. Gift Books: " +
          "Giveaways are available on a first-come, first-served basis while supplies last.",
        "Drop a letter in Santa's mailbox, make a holiday keepsake, enjoy seasonal snacks, and take photos with the Winter " +
          "Wonderland display and its inflatable characters. The program is recommended for children ages 0 to 10. Look for " +
          "surprises and book giveaways. Books are first come, first served while supplies last.",
      ],
      ["Program lovingly sponsored by the Friends of the Berryessa Library.", "The Friends of the Berryessa Library sponsor the program."],
      [
        "A simple craft for young children: creating a foam refrigerator magnet to celebrate Hanukkah! Please note that " +
          "supplies are limited and may run out before program concludes. Held in the children's area. Recommended for ages " +
          "4-7, and families. No registration required.",
        "Make a foam refrigerator magnet to celebrate Hanukkah. Supplies are limited and may run out before the program " +
          "ends. The craft takes place in the children's area and is recommended for children ages 4–7 and their families. No " +
          "registration is required.",
      ],
      [
        "Bilingual Music and Movement in English and Vietnamese is designed to accommodate a mix of ages and invites the " +
          "entire family to participate in early literacy activities through songs, rhymes, finger plays, and movement " +
          "activities both in English and Vietnamese. Music and Movement is a fun and interactive experience for the whole " +
          "family that promotes the joys of learning for all ages. This program is geared for children of all ages and their " +
          "parents/caregivers! Following the Storytime, kids will learn to make a simple and creative craft to take home! " +
          "We host Vietnamese Storytime and Craft every Friday, plus a special bilingual session on the fourth Tuesday of each month.",
        "Children of all ages and their families or caregivers can build early literacy skills through songs, rhymes, " +
          "fingerplays, and movement in English and Vietnamese. After storytime, kids will learn to make a simple craft to " +
          "take home. We host Vietnamese Storytime and Craft every Friday, plus a special bilingual session on the fourth Tuesday of each month.",
      ],
      [
        /On (\d{1,2}\/\d{1,2}), our Storytime will be Pets themed\./g,
        "On $1, storytime will feature pets.",
      ],
      [
        'Then, due to a generous community donation of brand new/mint condition small stuffed animals, during Stay & Play we will have a "Faux Paws" pet adoption.',
        'During Stay & Play, children can take part in a "Faux Paws" adoption. The community donated small stuffed animals in new or like-new condition.',
      ],
      [
        "Children can choose a friend to take home, and we will have adoption certificates to commemorate the moment as well as encourage personal responsibility needed for pet ownership. While supplies last; first-come, first-served.",
        "Children can choose a stuffed animal to take home. Adoption certificates mark the occasion and encourage the responsibility that comes with pet ownership. Stuffed animals are available on a first-come, first-served basis while supplies last.",
      ],
      [
        /Storytime: (\d{1,2}:\d{2})-(\d{1,2}:\d{2} [AP]M); Stay & Play\/"Faux Paws" Pet Adoption (\d{1,2}:\d{2} [AP]M)-(\d{1,2}:\d{2} [AP]M)\./g,
        'Storytime runs from $1 to $2. Stay & Play and the "Faux Paws" pet adoption run from $3 to $4.',
      ],
      [
        /using (?:a )?Micro: ?bit, a tiny computer board, and Micro ?Blocks, a visual block coding language\./gi,
        "using a micro:bit, a tiny computer board, and MicroBlocks, a visual block coding language.",
      ],
      ["or a Mac Book with a USB-A adapter.", "or a MacBook with a USB-A adapter."],
      [
        "Children ages 9-14 are invited to register for this fun program where they will discover how hardware and software work together!",
        "This workshop shows children ages 9–14 how hardware and software work together.",
      ],
      [
        "Students will use them together to learn how to make lights blink, create sound effects, utilize sensors, and write code to navigate a small programmable car.",
        "Students will use both tools to learn to make lights blink, create sound effects, use sensors, and write code to control a small programmable car.",
      ],
      [
        /If you have a question about a device, please direct it to ([^,.]+), ([\w.+-]+@[\w.-]+\.[A-Za-z]{2,})\./g,
        "For device questions, email $1 at $2.",
      ],
      [
        "Each participant will work on their own device with live instructor support throughout. There will be a live demonstration of the 3D printer working.",
        "Each participant will work on their own device with live instructor support throughout. See a live demonstration of a 3D printer.",
      ],
      [
        "Come join us for an introduction to 3D printing and CAD! We will learn how to use Tinkercad and how 3D printing works. There will be a live demonstration of the 3D printer working." +
          " Participants may receive a 3D-printed giveaway for taking part.",
        "This workshop introduces 3D printing and computer-aided design (CAD). Learn to use Tinkercad for 3D design and see how a 3D printer works in a live demonstration." +
          " Participants may receive a 3D-printed giveaway for taking part.",
      ],
      [
        "Parents need to stay with their children if the children do not have/know their username and password for Tinkercad.",
        "Parents must stay with children who don't have a Tinkercad account or don't know their login details.",
      ],
      ["author of Love Letters To The Dirty South.", "author of Love Letters to the Dirty South."],
      [
        "discuss the entanglement and impacts of the carceral system on the Vietnamese American refugees and their families.",
        "discuss how Vietnamese American refugees and their families encounter and are affected by the carceral system.",
      ],
      [
        "Following a brief talk about her journey, the floor will open for an interactive Q&A and refreshments.",
        "A brief talk about her journey will be followed by a Q&A and refreshments.",
      ],
      [
        "Copies of the book will be available for purchase by the Friends of the Tully Library and a portion of proceeds will go toward library programs.",
        "Copies of the book will be available for purchase through the Friends of the Tully Library. A portion of the proceeds will go toward library programs.",
      ],
      [
        "This program is: Balloon Inflator: A fun demo where everyday ingredients generate gas to blow up a balloon.",
        "In the Balloon Inflator demo, everyday ingredients generate gas that inflates a balloon.",
      ],
      [
        "In this drop-in program participants will learn to make simple tissue paper flowers",
        "In this drop-in program, participants will learn to make simple tissue paper flowers",
      ],
      [
        "Stop by Edenvale Branch at the Information desk to pick up a STEM Kit: Buzz Off.",
        "Pick up a Buzz Off STEM kit at the information desk at Edenvale Branch Library.",
      ],
      [
        "Investigate learn about the effects of air passing over a taut rubber band.",
        "Investigate what happens when air passes over a taut rubber band.",
      ],
      [
        /Kits will be available during library open hours beginning ([A-Za-z]+, [A-Za-z]+ \d+) to ([A-Za-z]+, [A-Za-z]+ \d+) while supplies last\./g,
        "Kits are available during library hours from $1, through $2, while supplies last.",
      ],
      [
        "Hooks, needles, yarn, and basic supplies provided while supplies last.",
        "Hooks, needles, yarn, and other basic supplies are available while they last.",
      ],
      ["One on One Tech Mentor Do you need help using a computer?", "Do you need help using a computer?"],
      [
        "Our Tech Mentor will do their best to assist you with your tech dilemmas such as setting up an email account and sending an email, web searches, etc.",
        "The tech mentor can help you with tasks such as setting up an email account, sending email, and searching the web.",
      ],
      [
        "கணினி உதவி கணினியைப் பயன்படுத்துவதில் உங்களுக்கு உதவி தேவையா?",
        "கணினியைப் பயன்படுத்துவதில் உங்களுக்கு உதவி தேவையா?",
      ],
      [/\. Registration Recommended\.?$/g, ". Registration is recommended."],
      [
        "In this interactive workshop, students will program robot cars to complete engaging challenges while exploring coding, sensors, engineering design, and computational thinking. " +
          "Through fun challenges, participants will explore how robots gather information, make decisions, and adjust their actions in real time while developing coding and computational thinking skills. No prior experience required.",
        "Students will program robot cars to complete challenges and learn how robots use sensors to gather information, make decisions, and adjust their actions in real time. " +
          "They'll practice coding, engineering design, and computational thinking. No prior experience is required.",
      ],
      [
        "Kids in Grades 4-8 will learn JavaScript coding and robotics with Sphero Bolt! And iPads! " +
          "Learn to roll, aim, control the LEDs, change heading, and detect collisions, and much more! " +
          "Learn JavaScript coding and robotics with Sphero Bolt! And iPads! " +
          "Learn to roll, aim, control the LEDs, change heading, and detect collisions, and much more!",
        "Kids in grades 4–8 will learn JavaScript coding and robotics with Sphero Bolt robots and iPads. " +
          "They'll learn to roll and aim a robot, control its LEDs, change its heading, and detect collisions.",
      ],
      ["Sábado, 5 de Diciembre de 2026 |", "Sábado, 5 de diciembre de 2026 |"],
      [
        /Sábado, (\d{1,2} de diciembre de \d{4}) \| (\d{1,2}:\d{2})–(\d{1,2}:\d{2} p\.m\.)/g,
        "Sábado $1, de $2 a $3",
      ],
      ["detectar colisiones ¡y mucho más!", "detectar colisiones y mucho más."],
      [
        /Sphero Edu (Thứ Bảy, ngày \d{1,2} tháng \d{1,2} năm \d{4}, từ \d{1,2}:\d{2} chiều đến \d{1,2}:\d{2} chiều) (?=Trẻ em)/g,
        "Sphero Edu. $1. ",
      ],
      [/\b12\/7 [-–—] Skate Park Build Challenge\.?$/g, "Try the Skate Park Build Challenge on 12/7."],
      [/\b12\/14 [-–—] Ocean Zones\.?$/g, "Explore ocean zones on December 14."],
      [
        "La sesión del 12 de Diciembre es una repetición de la clase impartida el 5 de Diciembre. Ese día se dará prioridad a los estudiantes que no hayan asistido a la sesión del5 de Diciembre.",
        "La sesión del 12 de diciembre repite la clase del 5 de diciembre. Ese día se dará prioridad a los estudiantes que no hayan asistido a la sesión del 5 de diciembre.",
      ],
      [
        "Meet one-on-one with Daniel, an experienced job interview coach to help you prepare by giving feedback on your resume and conducting a mock interview.",
        "Meet one-on-one with Daniel, an experienced job interview coach who will review your resume and conduct a mock interview.",
      ],
      [
        "Be prepared to share things with Daniel such as a current resume, the job position description you applied for, and if you can, come dressed as if you were going in to the actual interview.",
        "Be ready to share a current resume and the description for the job you applied for. If you can, dress as you would for the interview.",
      ],
      ["The one hour time slots to pick from are as follows:", "Choose one of these one-hour time slots:"],
      [
        "Sessions are one hour in length. Be ready to share a current resume and the description for the job you applied for. If you can, dress as you would for the interview. " +
          "You must register for this event and registration ends the Thursday before the program. If you registered successfully, you will get a registration confirmation email with a link to pick your choice of time for this Saturday's program. " +
          "Each session is one hour (15-30 minutes for interviewing + 30-45 minutes for helpful feedback). Choose one of these one-hour time slots:",
        "Be ready to share a current resume and the description for the job you applied for. If you can, dress as you would for the interview. " +
          "Registration is required and closes the Thursday before the program. The confirmation email includes a link to choose a time for Saturday. " +
          "Each session lasts one hour, with 15-30 minutes for the interview and 30-45 minutes for feedback. Choose one of these time slots:",
      ],
      [
        /Each session lasts one hour, with (\d+)-(\d+) minutes for the interview and (\d+)-(\d+) minutes for feedback\./g,
        "Each session lasts one hour, with $1–$2 minutes for the interview and $3–$4 minutes for feedback.",
      ],
      [
        /Choose one of these time slots: (\d+:\d+) - (\d+:\d+) am or (\d+:\d+) am - (\d+:\d+) pm\./g,
        "Choose either $1–$2 AM or $3 AM–$4 PM.",
      ],
      [
        "You applied for a job and received a call back for an interview. Congratulations! Do you want help preparing for the interview?",
        "Got a callback for a job interview?",
      ],
      [
        "Be ready to share a current resume and the description for the job you applied for.",
        "Be ready to share a current resume and the job description.",
      ],
      [
        /Join our wonderful volunteer instructor Audrey Chen for line dancing classes\. Have fun and enjoy music while performing calorie-burning dance movements!( Some line dancing experience is preferred but not required\.)? Please note this will be an indoor program\./g,
        "Volunteer instructor Audrey Chen leads indoor line dancing classes set to music.$1",
      ],
      [
        /Please note that there is a (\d+) minute buffer to include any set up and help prevent any overlap between appointments\./g,
        "A $1-minute buffer allows for setup and helps keep appointments from overlapping.",
      ],
      [
        "During this workshop, we will go through posture, breathing techniques, how to relax the body and how to focus during meditation.",
        "You'll practice meditation posture and breathing techniques and learn how to relax and focus.",
      ],
      [
        "They will only accept new-in-package and unwrapped toys.",
        "Please bring new toys in their original packaging, without gift wrap.",
      ],
      [
        /This Toy Drive will take place in the Internet Cafe on Saturday, ([A-Z][a-z]+ \d{1,2})(?:st|nd|rd|th), but on Sunday ([A-Z][a-z]+ \d{1,2})(?:st|nd|rd|th), it will take place in the Community Room from /g,
        "The toy drive takes place in the Internet Cafe on Saturday, $1. On Sunday, $2, it's in the Community Room from ",
      ],
      ["Join us at Evergreen library on Saturdays for LEGO fun.", "Join us at Evergreen Library on Saturdays for LEGO fun."],
      ["LEGO and Duplo pieces", "LEGO and DUPLO pieces"],
      [
        "Plus, children and teens under the age of 18 can take home a Free book to keep, while supplies last.",
        "Children and teens under 18 can take home a free book while supplies last.",
      ],
      [
        "Pre-registration not required, but space is limited. Participants must pick up a ticket at the Information Desk, and participants must be present to pick up a ticket (families may not pick up tickets for children who are not there). Tickets will become available 30 minutes prior to the start of each session.",
        "No advance registration is required, but space is limited. Everyone needs a ticket and must be present to pick it up at the information desk. Tickets are available 30 minutes before each session.",
      ],
      [
        "Join this workshop to learn how to use and navigate Google Drive including create documents, spreadsheet, presentation and more.",
        "Get to know Google Drive and learn how to create documents, spreadsheets, and presentations.",
      ],
      [
        /The workshop takes place on the following Fridays: Friday, ([A-Z][a-z]+ \d{1,2}) from (\d{1,2}(?::\d{2})? to \d{1,2}(?::\d{2})? [ap]\.m\.) Friday, ([A-Z][a-z]+ \d{1,2}) from (\d{1,2}(?::\d{2})? to \d{1,2}(?::\d{2})? [ap]\.m\.)/g,
        "The first workshop is Friday, $1, from $2 The second is Friday, $3, from $4",
      ],
      [
        "Join us for a creative jewelry making craft workshop. Learn how to design and create your own unique bracelet using colorful beads and charms, and take home your very own beaded bracelet.",
        "Learn to design and make a bracelet with colorful beads and charms, then take it home.",
      ],
      [
        "Join us to create winter holiday buttons with the designs showed above! These are pins you can display on clothes, backpacks, lanyards and more! You will be able to pick 2 designs of the same or different size to take home.",
        "Make winter holiday buttons to pin to clothing, backpacks, or lanyards. Choose 2 designs in matching or different sizes to take home.",
      ],
      [
        "Join Hour Of AI and have fun learning how AI makes decisions. Participants in this is an interactive digital literacy sort and classify items, practice making predictions, and complete a matching check for understanding how AI makes decisions.",
        "In this interactive digital literacy workshop, learn how AI makes decisions by sorting and classifying items, making predictions, and completing a matching exercise.",
      ],
      [
        "Participants will work through puzzles making the program react to events. At the end of the puzzle, you will have the opportunity to customize their game with different speeds and sounds.",
        "Work through puzzles that make the program react to events. Then customize your game with different speeds and sounds.",
      ],
      [
        /Participants must (?:bring|being) their own headphone\. It is highly recommend participants also bring their own device\./g,
        "Participants must bring their own headphones. The library also strongly recommends bringing your own device.",
      ],
      ["Discover coding and creativity with micro: bits!", "Discover coding and creativity with micro:bits!"],
      ["through fun winter holiday themed projects.", "through projects themed around the winter holidays."],
      ["Learn how to code the micro: bit to", "Learn how to code the micro:bit to"],
      ["create your own holiday light show! No prior experience needed. All materials", "create your own holiday light show! All materials"],
      [
        "Designs are considered printable if able to load and save on a Creality K1C, but library staff have the right to refuse any print job.",
        "A design is printable if it can be loaded and saved on a Creality K1C. Library staff may refuse any print job.",
      ],
      [
        /All prints must take less than (\d+) hours to print\. All prints are free and must meet the criteria above and below\./g,
        "Each print must take less than $1 hours. Printing is free for designs that meet these requirements.",
      ],
      [
        "Each week, participants will experience an exciting, new STEAM adventure involving hands-on activities that integrate different aspects of STEAM and showcase how STEAM concepts are applied in the real world (a list of session topics may be found here).",
        "Each week, a new hands-on activity brings several STEAM subjects together and shows how they apply in the real world.",
      ],
      [
        "This free, interactive workshop is led by local high school students from Next Vision AI, whose community AI education work was recently featured in the Mercury News, and helps older adults explore AI—no prior experience required.",
        "Local high school students from Next Vision AI lead this free, interactive AI workshop for older adults. The Mercury News recently featured their community AI education work. No prior experience is required.",
      ],
      [
        "Through a guided ChatGPT demonstration and hands-on practice,* participants",
        "Through a guided ChatGPT demonstration and hands-on practice, participants",
      ],
      [
        "*A laptop, smartphone or iPad is recommended for the hands-on portion of the workshop but is not required. Participants who wish to follow along are encouraged to create a free ChatGPT account beforehand. *Participants may bring their own laptop, smartphone, or iPad. Library iPads will be provided for participants who do not have a device.",
        "A laptop, smartphone, or iPad is recommended for hands-on practice. The library will provide iPads for anyone without a device. If you'd like to follow along, consider creating a free ChatGPT account beforehand.",
      ],
      [
        "Celebrate the Winter Holidays with fun activities, arts & crafts, games, prize drawings, and balloon art.",
        "Celebrate the winter holidays with activities, arts and crafts, games, prize drawings, and balloon art.",
      ],
      [
        "Santa will also be making a special appearance at the library to hear your wishes and wish all attendees a Happy Holidays.",
        "Santa will visit the library to hear your wishes and wish everyone happy holidays.",
      ],
      [
        /This program is primarily for children age (\d+-\d+) and their parents\/caregivers,/g,
        "This program is primarily for children ages $1 and their parents or caregivers,",
      ],
      [
        "Come join us as we use the burst effect on the iPad to capture an epic, live action shot! Once we've found our perfect photo, we'll be using the Keynote app to add your own personal flair to your masterpiece.",
        "Use the iPad's burst effect to capture a live-action shot. Then choose your favorite photo and add your own touches in Keynote.",
      ],
      [
        /Props will be available; there is no requirement for recording yourself\. Recommended ages (\d+)\+ Free\./g,
        "Props will be available. You don't have to record yourself. Recommended for ages $1 and up. Free.",
      ],
      [
        "Join us for as we ring in the holiday season by making ornaments! Its holiday fun for the whole family!",
        "Join us as we ring in the holiday season by making ornaments! It's holiday fun for the whole family!",
      ],
      [
        /(The library also strongly recommends bringing your own device\. Free, with limited capacity\. Tickets available at the desk \d+ minutes before) program starts\./g,
        "$1 the program starts.",
      ],
      [
        "Join us to learn about the U.S. citizenship process, including: Outline the naturalization process; Review civics (2008 & 2025); Practice reading & writing; Analyze the interview questions; Provide references & resources; Mock interviews, depending on availability.",
        "Review the steps of U.S. naturalization and study the 2008 and 2025 civics materials. You'll also practice reading and writing, discuss interview questions, and get references and resources. Mock interviews are offered when available.",
      ],
      SJPL_STORYTIME_SECOND_SESSION_EDIT,
      SJPL_COLLEGE_CAPACITY_EDIT,
      ["Join us for a welcoming and respectful environment for adult learners to practice and gain confidence speaking English.", "Adult learners can practice speaking English and build confidence in a welcoming, respectful group."],
      ["Students will practice writing in real-world applications for home, school, and work.", "Students will practice writing for everyday situations at home, school, and work."],
      [/#digitalskillbuildingpathways #dsb Digital Skills:? Free\./g, "Free."],
      [/([.!?]) (?:#digitalskillbuildingpathways )?#dsb Digital Skills\.?$/g, "$1"],
      [
        /Advanc(?:e|ed) registration required[;,] drop-ins not available\. Please call or stop by the Vineland Branch Library to book a (\d+)-minute session with our staff\. Only one (\d+)-minute appointment per day,? please\./g,
        "Call or visit Vineland Branch Library in advance to book a $1-minute session with a staff member. Drop-ins are unavailable. Limit one $2-minute appointment per day.",
      ],
      [
        "Seating for Storytime is available on a first-come, first-served basis. A limited number of tickets will be distributed at the Information Desk when the Library opens.",
        "Seating is first come, first served. The library starts handing out a limited number of tickets at the information desk when the branch opens.",
      ],
      SJPL_STORYTIME_OVERFLOW_EDIT,
      SJPL_STORYTIME_OVERFLOW_SEATING_EDIT,
      [
        /Free, with limited capacity\. Tickets available at the desk (\d+) minutes before the program starts\. All individuals \(of any age\) attending need a ticket and must be present to receive their ticket\./g,
        "Free, with limited capacity. Tickets are available at the desk $1 minutes before the program starts. Everyone attending, regardless of age, needs a ticket and must be present to get one.",
      ],
      [
        "In this class, you will: Build an everyday English vocabulary; Understand basic grammar concepts; Read simple texts and write basic sentences; Gain confidence using English in daily life.",
        "Build an everyday English vocabulary and learn basic grammar. Practice reading simple texts and writing basic sentences to gain confidence using English in daily life.",
      ],
      [
        "En esta clase podrás: Desarrollar vocabulario en inglés para la vida diaria. Comprender conceptos básicos de gramática. Leer textos sencillos y escribir oraciones básicas. Ganar confianza para usar el inglés en situaciones cotidianas.",
        "Aprende vocabulario en inglés para la vida diaria y conceptos básicos de gramática. Practica la lectura de textos sencillos y la escritura de oraciones básicas para usar el inglés con más confianza.",
      ],
      [
        /¡Inscríbete ahora! ¡El cupo es limitado! Se requiere (?:y )?registración previa\./g,
        "El cupo es limitado y se requiere inscripción previa.",
      ],
      [
        "¡Inscríbete ahora! ¡El cupo es limitado! Se requiere una evaluación y registración previa.",
        "El cupo es limitado. Se requieren una evaluación y una inscripción previas.",
      ],
      [
        "In this program, get personal assistance with basic college readiness and advice when preparing yourself to further your education.",
        "Get help preparing for college.",
      ],
      [
        "These in-person sessions can help strengthen your knowledge, goals, letter writing, and test-taking skills to improve your college application and set you up for future success!",
        "These in-person sessions can help you build your knowledge, clarify your goals, and improve your letter-writing and test-taking skills as you prepare your college application.",
      ],
      [
        /Join AACI YTI to paint along with a professional artist who has been teaching art for over (\d+)\+ years\./g,
        "Join AACI YTI to paint with a professional artist who has taught art for more than $1 years.",
      ],
      [
        "Learn acrylic techniques to create unique, and original pieces of art on canvas. This month, we'll create a holiday/winter themed painting.",
        "Learn acrylic techniques to create original artwork on canvas. This month, you'll make a painting with a holiday or winter theme.",
      ],
      [
        /In the end, you will be proud to show your original newly minted artwork! Recommended for ages (\d+)\s*[-–]\s*(\d+) Free\. Registration [Rr]equired\./g,
        "Recommended for ages $1 to $2. Free. Registration required.",
      ],
      [
        "Join us after for Stay & Play, a playtime for children and their caregivers to socialize and explore.",
        "Stay & Play follows storytime, giving children and their caregivers time to socialize and explore.",
      ],
      [
        /^Volunteer Away Your Fines at (\$\d+(?:\.\d{2})?) per hour and earn community service hours while helping the library maintain a clean and welcoming environment\./g,
        "You can receive $1 per hour in credit toward your library fines and earn community service hours while helping keep the library clean and welcoming.",
      ],
      [
        "Volunteers may be asked to assist with: Cleaning materials, bookshelves, furniture, and computers; Children's toys cleanup.",
        "Volunteers may be asked to clean library materials, bookshelves, furniture, computers, and children's toys.",
      ],
      [
        /Details and Requirements: Must be able to commit to the (\d+)-minute session; Anyone under the age of (\d+) must volunteer alongside a parent\/guardian; No experience or special skills necessary; The library will provide supplies\./g,
        "Volunteers must be able to commit to the $1-minute session. Anyone under $2 must volunteer with a parent or guardian. No experience or special skills are required. The library provides supplies.",
      ],
      [
        "Join us as we celebrate the holiday season with a visit from Santa and Mrs. Claus. " +
          "Santa will lead our Storytime and then will be present for photo ops afterwards. " +
          "This program is geared for children of all ages and their parents/caregivers!",
        "Celebrate the holidays with Santa and Mrs. Claus. Santa will lead storytime and stay afterward for photos. " +
          "The program is for children of all ages and their parents or caregivers.",
      ],
      [
        /Tickets are required for photo ops\. Seating is first[- ]come, first[- ]served\./g,
        "Tickets are required for photos. Seating is first come, first served.",
      ],
      [
        "Tickets are required for photo ops. Seating for Storytime is available on a first-come, first-served basis. " +
          "A limited number of tickets will be distributed at the Information Desk when the library opens",
        "Tickets are required for photos. Seating is first come, first served. The library starts handing out " +
          "a limited number of tickets at the information desk when the branch opens",
      ],
      [
        /^Special story time for children with Santa in the picture book area of the library\. Join us for stories, songs, and craft\. Photo opportunity afterward\. This program is geared for children of all ages and their parents\/caregivers!/g,
        "Join Santa for stories, songs, and a craft in the library's picture book area. Stay afterward for a photo. Children of all ages and their parents or caregivers are welcome.",
      ],
      [
        /^Join us for socializing, finding new friends and having fun with art, crafts, and games!/g,
        "Meet new people and enjoy art, crafts, and games.",
      ],
      [
        /^Our library volunteer and experienced stamp collector from San Jose Stamp Club invites you to attend a meeting to learn about the fun and educational opportunities with collecting stamps\./g,
        "A library volunteer and experienced collector from the San Jose Stamp Club invites you to a meeting to learn about stamp collecting.",
      ],
      [/\b([A-Z][a-z]+ \d{1,2})\s*[-–—]\s*Train craft\.?(?=$| Free\.)/gi, "On $1, make a train craft."],
      [
        "This program meets every other Monday from 8/24 - 11/30 from 4:15 PM-5:15 PM",
        "This program meets every other Monday from 8/24 to 11/30. Sessions run from 4:15 PM to 5:15 PM",
      ],
      [
        "every Monday afternoon from 1:00-6:30 PM in the lobby of Bascom Library",
        "every Monday afternoon from 1:00 to 6:30 PM in the lobby of Bascom Library",
      ],
      [
        "Practice playing the Pokémon Trading Card Game. We will have tutorial decks that teach you how to play and cards that you can use to construct and play a deck.",
        "Practice playing the Pokémon Trading Card Game. Use a tutorial deck to learn the rules. You can also build your own deck with the cards provided and try it out.",
      ],
      [
        "who attended our 3D Design & Printing workshop and now want to try their hands at it.",
        "who attended our 3D Design & Printing workshop and are ready for hands-on practice.",
      ],
      [
        "The resume review will be a 15-minute one-on-one meeting, during which the Librarian will identify what needs to be improved and can help organize your information.",
        "During the 15-minute one-on-one review, the librarian will point out what to improve and can help you organize your information.",
      ],
      [
        "Drop-in, hang out and connect with other teens. Each month we'll provide supplies for a different art activity. 2026: December: Iron-on Mini Drawstring Bag: We'll have several designs to choose from Free. No registration required.",
        "Drop in to hang out and connect with other teens. Each month we'll provide supplies for a different art activity. In December 2026, choose from several iron-on designs for a mini drawstring bag. Free. No registration required.",
      ],
      [
        "Beginner English Class for students who want to improve on basic speaking and listening skills.",
        "This beginner English class is for students who want to improve their basic speaking and listening skills.",
      ],
      [
        "Details and Requirements: Must arrive promptly to sign in at the Information Desk; Must sign a waiver form provided (parents must sign for those under the age of 18); Anyone under the age of 15 must volunteer alongside a parent/guardian; Must be able to commit to the full session (3:30 PM - 4:30 PM); No experience or special skills necessary; Training and supplies will be provided.",
        "Arrive on time to sign in at the information desk. A signed waiver is required. A parent must sign for anyone under 18. Anyone under 15 must volunteer with a parent or guardian. Volunteers must commit to the full session (3:30 PM - 4:30 PM). No experience or special skills are necessary. Training and supplies are provided.",
      ],
      ["Forevery Young by Hayley Mills", "Forever Young by Hayley Mills"],
      [
        "Want to grow in understanding basic math concepts and working on basic competitive math skills? Join us in Santa Teresa Junior Math Club and see your math and problem-solving skills improve!",
        "Build confidence with basic math concepts and practice skills used in math competitions at the Santa Teresa Junior Math Club.",
      ],
      [
        /For children in (\d+)(?:st|nd|rd|th) through (\d+)(?:st|nd|rd|th) grade \(geared towards ages (\d+)-(\d+) years old\)\./g,
        "For children in grades $1 through $2, geared toward ages $3 to $4.",
      ],
      [
        /Walk-ins welcome until program participant capacity (?:is )?reached\. Sessions are not related, so you can join any time!/g,
        "Walk-ins are welcome until the session is full. Each session stands on its own, so you can join at any time.",
      ],
      [
        /Designs must print in (\d+ hours?) (\d+ minutes?) - if you're not sure how long your design will take to print, email/g,
        "Designs must print in $1 and $2. If you're unsure how long your design will take to print, email",
      ],
      [/Designs must print in (\d+ hours? and \d+ minutes?)\./g, "Designs must finish printing within $1."],
      ["All ages welcome to participate.", "All ages are welcome."],
      [
        /Free\. In-person\. No registration required\. Practice your English speaking and listening skills through our weekly conversation club! Each session is conducted in[- ]person by a library volunteer\./g,
        "Practice speaking and listening in English at a free, in-person conversation club led by a library volunteer. The club meets weekly. No registration required.",
      ],
      [
        /Llama al (\(\d{3}\) \d{3}-\d{4}) para registrarte\. Por favor, entre a la biblioteca/g,
        "Llame al $1 para inscribirse. Por favor, entre a la biblioteca",
      ],
      [
        "Por favor, entre a la biblioteca por la puerta del lado de la entrada/estacionamiento.",
        "Entre por la puerta del lado del acceso vehicular y del estacionamiento.",
      ],
      [
        "Please enter the library through the door located on the driveway/parking lot side of the building.",
        "Use the door on the side of the building by the driveway and parking lot.",
      ],
      [
        "Please note that the One-On-One Reading Tutor for Kids is a program to encourage young readers to practice their reading skills with an adult volunteer.",
        "This program gives young readers a chance to practice with an adult volunteer.",
      ],
      [
        "Our reading coach will listen to children read and provide support in reading and comprehension.",
        "The reading coach will listen as children read and help them improve their reading and comprehension.",
      ],
      [
        /Until (\d{1,2}(?::\d{2})? [ap]m),? the storytime librarian and special toys will be on the Children's Room floor to keep the fun going\./gi,
        "The storytime librarian will be on the Children's Room floor with special toys until $1.",
      ],
      [
        "The storytime librarian will be on the Children's Room floor with special toys",
        "The storytime librarian will be in the Children's Room with special toys",
      ],
      [/(The storytime librarian will be in the Children's Room with special toys until \d+:\d+) pm\./g, "$1 PM."],
      ["Participants must be ages 10 and up.", "Participants must be at least 10 years old."],
      SJPL_FIRST_COME_MATERIALS_EDIT,
      [
        "Each week we focus on a different themed artwork or craft.",
        "Each week features an art or craft project with a different theme.",
      ],
      [
        /Drop in and join us every Monday from (\d{1,2}) PM-(\d{1,2}) PM for an evening of STEM-related family fun!/g,
        "Drop in every Monday from $1 to $2 PM for family STEM activities.",
      ],
      [
        "Participants can also use their session to read away their fines! Just inform your coach (open to youth only).",
        "If you'd like to use your reading session to reduce your library fines, tell your coach. This option is open to youth only.",
      ],
      [
        "This program is geared for children of all ages and their parents/caregivers! Following the Storytime, kids will learn to make a simple and creative craft to take home! Free, no registration is required.",
        "Children of all ages and their parents or caregivers are welcome. After storytime, children will learn to make a simple craft to take home. The program is free. No registration is required.",
      ],
      ["the TeenHQ Maker Space!", "the TeenHQ MakerSpace!"],
      [
        "Please note that each device requires time to set up, use, and complete whatever task you're wanting to use the space for. Be sure that you have enough time in your schedule to attend the program. Not all tasks may be completed before the end of the program and you may need to return to get your completed items or pause your task and restart at another studio session.",
        "Allow enough time to set up the equipment and work on your project. If your work takes longer than one studio session, you may need to come back to pick up a finished item or continue the project at another session.",
      ],
      [
        /Poster Printer, Glow ?Forge, Sewing & Serger Machines, Cricut, Button Press, and miscellaneous craft supplies\./g,
        "a poster printer, a Glowforge laser cutter, sewing machines and sergers, a Cricut, a button press, and assorted craft supplies.",
      ],
      [/Glow ?Forge: Create a custom engraved object\./g, "Glowforge: Create a custom engraved object."],
      [
        "Object should follow similar guidelines to the Custom Keychain Program. Complexity of request is at the discretion of the librarian.",
        "Follow guidelines similar to those for the Custom Keychain Program. The librarian decides how complex a request can be.",
      ],
      [
        /Free\. No registration required\. 11\/23 - Magnet Mazes\.?$/g,
        "Admission is free. Registration is not required. The November 23 activity is Magnet Mazes.",
      ],
      [/(^|[.!?] )Free, No Registration\.?$/g, "$1Free. No registration required."],
      ["These sessions are open to all adults and includes optional", "These sessions are open to all adults and include optional"],
      ["Typical agenda for this one hour as followed:", "The agenda for a typical one-hour session is as follows:"],
      ["a usar estructuras gramaticales simples y a ampliar tu vocabulario", "a usar estructuras gramaticales simples y a ampliar su vocabulario"],
      [
        "Get into the rhythm of fitness with our Bollywood Dance program! Join us for this exciting volunteer-led program and learn Bollywood Dance moves for fun and fitness!",
        "This volunteer-led program teaches Bollywood dance moves for fun and fitness.",
      ],
      [
        /^Our partner, Budding Leaders, is hosting arts and crafts classes for ages 4\+ with adult help, 8\+ solo\. We will supply materials and samples and help you create beautiful artwork\. Tickets available at the desk 30 minutes before (?:the )?program starts\. All individuals \(of any age\) attending need a ticket and must be present to receive their ticket\.$/g,
        "Budding Leaders hosts arts and crafts classes for children ages 4 and up. Children younger than 8 need adult help. Materials, samples, and help with the project are provided. " + SJPL_DESK_TICKET_COPY,
      ],
      ["Storytime Tickets & Seating This event", "Storytime Tickets & Seating: This event"],
      [
        "Free, with limited capacity. As we navigate pandemic life, here are a few modifications to our Storytime: ",
        "Storytime is free, and space is limited. ",
      ],
      [
        /A second Storytime session will follow the first if the first session reaches (?:the )?maximum capacity of (\d+) participants\./g,
        "If the first session reaches $1 participants, the library will hold a second session.",
      ],
      ["Best for children ages 0-8 with their caregivers; all families welcome!", "This program is best for children ages 0–8 and their caregivers. All families are welcome."],
      ["This program is geared for children of all ages and their parents/caregivers! After Storytime concludes, we invite you to Stay & Play!", "After storytime, families are invited to Stay & Play."],
      [
        /Due to limited capacity, please get a ticket at the Information Desk up to (\d+) minutes prior to storytime\./g,
        "Due to limited capacity, pick up a ticket at the information desk up to $1 minutes before storytime.",
      ],
      [
        /Lapsit Storytime - (\d{1,2}(?::\d{2})? to \d{1,2}(?::\d{2})? a\.m\.) Stay & Play - /g,
        "Lapsit Storytime runs from $1 Stay & Play runs from ",
      ],
      [
        /Baby Lapsit Storytime: (\d{1,2}:\d{2}) - (\d{1,2}:\d{2}) am; Stay & Play: (\d{1,2}:\d{2}) am - (\d{1,2}:\d{2}) pm\./g,
        "Baby Lapsit Storytime runs from $1 to $2 a.m. Stay & Play runs from $3 a.m. to $4 p.m.",
      ],
      [
        /Some special toys and the [Ss]torytime librarian will join in the fun, giving babies and parents time to connect\./g,
        "Special toys will be available, and the storytime librarian will join in, giving babies and parents time to connect.",
      ],
      ["Storytime: 4:00-4:30 PM; Stay & Play: 4:30 PM-5:00 PM.", "Storytime runs from 4:00 to 4:30 PM. Stay & Play runs from 4:30 to 5:00 PM."],
      [
        /This program is geared for children (\d+) to (\d+) years of age and their parents\/caregivers, but all children are welcome[.!](?=\s|$)/g,
        "The program is designed for children ages $1 to $2 and their parents or caregivers. Children of all ages are welcome.",
      ],
      [
        /Storytime: (\d{1,2}:\d{2})[-–](\d{1,2}:\d{2} [AP]M); Stay & Play: (\d{1,2}:\d{2}(?: [AP]M)?)[-–](\d{1,2}:\d{2} [AP]M)\./g,
        "Storytime runs from $1 to $2. Stay & Play runs from $3 to $4.",
      ],
      ["This experience aims to set your child's curiosity of light aglow and presents 3 unique activities.", "The workshop includes 3 activities that encourage curiosity about light."],
      [
        "This workshop is an adults-only craft program; all skill levels are welcome to join and sign up. Registration not required.",
        "Adults of all skill levels are welcome. No registration is required.",
      ],
      [/(^|[.!?] )Registration not required(?:\.|$)/g, "$1No registration is required."],
      [
        "For parking, please use street parking in the neighborhood area as the library is currently sharing the elementary school's parking lot.",
        "Please park on nearby streets while the library shares the elementary school's parking lot.",
      ],
      ["We have a large selection to choose from, including new games and classic games that everyone of all ages can enjoy.", "Choose from a wide selection of new and classic games for all ages."],
      ["with a limited amount of tickets available, once", "with a limited number of tickets available once"],
      [
        "Interested in becoming a volunteer at the library? Start here: https://www.sjpl.org/volunteer-how-to/ No registration required.",
        "No registration is required. If you'd like to volunteer, visit https://www.sjpl.org/volunteer-how-to/",
      ],
      [
        "To learn more about Poponta, please visit: https://ja-jp.facebook.com/popontanokai/ Free, with limited capacity.",
        "Visit https://ja-jp.facebook.com/popontanokai/ to learn more about Poponta. Admission is free, and capacity is limited.",
      ],
      [
        "Preschool-age children and their parents/caregivers are invited to the West Valley Branch Library",
        "Preschool-age children and their parents or caregivers are invited to the West Valley Branch Library",
      ],
      ["and movement activities all in the Japanese language.", "and movement activities, all in Japanese."],
      ["Poponta is comprised of a group of volunteers", "Poponta is a group of volunteers"],
      // HICAP booking hours are source facts; repair only the range connector.
      [/\b(between (?:[1-9]|1[0-2])(?::[0-5]\d)? [AP]M)\s*[-–]\s*((?:[1-9]|1[0-2])(?::[0-5]\d)? [AP]M)(?= to set up a free one-on-one counseling appointment\b)/g, "$1 and $2"],
      ["Se requiere y registración previa.", "Se requiere registración previa."],
      [/(Fines are forgiven at the rate of \$\d+(?:\.\d{1,2})?\/hr) Details and Requirements:/g, "$1. Details and requirements:"],
      ["Northern Ca Network", "Northern CA Network"],
      ["The Clear prompt method: Context, Lens, Expected Outcome, Assets, Review", "The CLEAR prompt method: Context, Lens, Expected Outcome, Assets, Review"],
      ["Cover Topics:", "Topics covered:"],
      ["what never to paste into a chat window This workshop", "what never to paste into a chat window. This workshop"],
      ["Participants to this dynamic and interactive workshop", "Participants in this dynamic and interactive workshop"],
      ["is a monthly Poetry program", "is a monthly poetry program"],
      ["This month - Poetry Center San Jose Presents: Featured Poet: Lawrence Kelly!", "This month's featured poet is Lawrence Kelly."],
      ["Lawrence Kelly is a Afro-latino", "Lawrence Kelly is an Afro-Latino"],
      ["a speaker on the Lgbt speaker's bureau", "a speaker with the LGBT speakers bureau"],
      ["Poetry Center San José 's", "Poetry Center San José's"],
      ...SJPL_MUSIC_SESSION_EDITS,
      ["meets weekly at the library in the library's Community Room", "meets weekly in the library's Community Room"],
      ["high beginners to advanced level English language learners", "English learners at levels from high beginner to advanced"],
      ["Creación de Resume y Carta de Presentación", "Creación de un currículum y una carta de presentación"],
      ["Our fall schedule is: September: How to Write a Story October: Spooky Story November: Thank-you Letter December: Letter to Santa January: Plot and Three Little Pigs Through different writing assignments students", "The schedule covers How to Write a Story (September), Spooky Story (October), Thank-you Letter (November), Letter to Santa (December), and Plot and Three Little Pigs (January). Through different writing assignments, students"],
      ["Libby (formerly Overdrive)", "Libby (formerly OverDrive)"],
      ["non-Overdrive e-books", "non-OverDrive e-books"],
      // Match the verified service list with or without a confirmed appointment length.
      [
        SJPL_ALMADEN_TECH_INTRO + " a 30-minute appointment for assistance with: " + SJPL_ALMADEN_TECH_LIST,
        "The Almaden Branch offers 30-minute tech help appointments. " + SJPL_ALMADEN_TECH_COPY,
      ],
      [
        SJPL_ALMADEN_TECH_INTRO + " an appointment for assistance with: " + SJPL_ALMADEN_TECH_LIST,
        "The Almaden Branch offers one-on-one tech help by appointment. " + SJPL_ALMADEN_TECH_COPY,
      ],
      // NASA spells the mission InSight: https://www.jpl.nasa.gov/missions/insight/
      ["Mars Science Laboratory, In Sight, and Mars 2020", "Mars Science Laboratory, InSight, and Mars 2020"],
      ["with our volunteers Mike, Sally & Matt. Kids are also welcome to practice reading to our volunteer.", "with our volunteers Mike, Sally, and Matt. Kids are also welcome to practice reading to one of the volunteers."],
      ["the i Movie app on the iPad and a full-sized Green screen", "the iMovie app on the iPad and a full-size green screen"],
      ["Join Nirav Sheth long time meditator as he discusses", "Join Nirav Sheth, a longtime meditator, as he discusses"],
      ["Desarrolle habilidades útiles para la escuela, el trabajo y la vida diaria.", "Desarrolla habilidades útiles para la escuela, el trabajo y la vida diaria."],
      ["Their organization is dedicated to educating writers", "The organization is dedicated to educating writers"],
      [
        "Topics may also include: ACT & SAT test prep; General Highschool or College advice on: choosing classes, " +
          "joining clubs, creating study plans or career goals, how to network with teacher or professors, choosing " +
          "and prepping for summer opportunities, resume & job application advice/help; College Application Process: " +
          "general questions, timeline advice, college selection, essay review, interview practice; Financial Aid: " +
          "Basic info on types of aid available and how it can help.",
        "Topics may also include ACT and SAT test prep. Get general high school or college advice on choosing classes, " +
          "joining clubs, making study plans or setting career goals, networking with teachers or professors, preparing " +
          "for summer opportunities, and writing resumes or applying for jobs. Get help with general questions about " +
          "applying to college, application timelines, choosing colleges, essay reviews, and interview practice. " +
          "Learn what kinds of financial aid are available and how they can help.",
      ],
      [
        "Please note that no specific financial advice will be given outside of general information and best practices.",
        "Financial aid guidance is limited to general information and best practices.",
      ],
      ["This week -- Like to play games with other kids?", "Do you like playing games with other kids?"],
      ["answering your AI questions/concerns", "addressing your questions or concerns about AI"],
      [/ \*Cash Only$/g, " Cash only."],
      ["By incorporating meditation into your daily routine you will", "By incorporating meditation into your daily routine, you will"],
      ["Brief Bio of Nirav Sheth Nirav is", "Brief bio of Nirav Sheth: Nirav is"],
      ["Prior to founding Stratosphere, Nirav has", "Prior to founding Stratosphere, Nirav had"],
      ["combine volunteering with joy of the holiday season?", "combine volunteering with the joy of the holiday season?"],
      ["prepare for the Winter holiday season.", "prepare for the winter holiday season."],
      ["decorate the Evergreen library!", "decorate the Evergreen Library!"],
      // Match this holiday list together; other volunteer programs use similar
      // opening bullets. Keep revised session lengths and age limits intact.
      [/Details and Requirements: • Must be able to commit to the full (\d+(?:\.\d+)?-hour session)\.? • Anyone under the age of (\d+) must volunteer alongside a parent\/guardian\.? • No experience or special skills necessary\. We will provide decorations! • Having fines is not required to participate\.?(?=$| [A-Z])/g, "Details and requirements: You must be able to commit to the full $1. Anyone under the age of $2 must volunteer alongside a parent/guardian. No experience or special skills are necessary. We will provide decorations! Having fines is not required to participate."],
      // List separators can appear late in normalization. Repair the complete
      // supplied service list at publication too; keep booking/contact facts.
      [/Basic smartphone, tablet, and computer help;? Setting up and using Email;? Downloading and using apps;? Making video calls \(Zoom, FaceTime, Google Meet, etc\.\);? Browsing the internet \(search engine basics, making simple searches, etc\.\);? Navigating the SJPL website and digital resources\.(?= Please note: Tech Mentor)/g, "basic smartphone, tablet, and computer help; setting up and using email; downloading and using apps; making video calls (Zoom, FaceTime, Google Meet, etc.); browsing the internet (search engine basics, making simple searches, etc.); navigating the SJPL website and digital resources."],
      // November 14 refresh: missing sentence boundaries and source grammar.
      ["www.SJPL.org/teensReach For ages", "www.SJPL.org/teensReach. For ages"],
      ["real world situations.", "real-world situations."],
      ["In partnership with SJSU Department of Communication Studies This program", "In partnership with the SJSU Department of Communication Studies. This program"],
      ['followed immediately by: Becoming an effective team player Free.', 'followed immediately by "Becoming an Effective Team Player." Free.'],
      ["Daniel Nayeri What to Expect:", "Daniel Nayeri. What to Expect:"],
      ["In the backdrop of World War II,", "Against the backdrop of World War II,"],
      ["afternoon of stories and craft for children", "afternoon of stories and a craft for children"],
      ["September --Back-to-School, October-- Halloween, November--Thanksgiving, and December--Santa/holidays", "September: Back-to-School; October: Halloween; November: Thanksgiving; and December: Santa / holidays."],
      ["on the Third Tuesday of every month", "on the third Tuesday of every month"],
      ["No registration required but space and supplies are limited This program", "No registration is required, but space and supplies are limited. This program"],
      ["While supplies lasts.", "While supplies last."],
      [/\b((?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}) - Litterbug craft(?=$| [A-Z])/g, "$1: Litterbug craft."],
      ["In-Person. Ages 5 and Up.", "In person. Ages 5 and up."],
      [/Kits generously provided by Friends of Village Square Library(?=$| [A-Z])/g, "Kits generously provided by Friends of Village Square Library."],
      ["Meeting once a week on Wednesdays at the Edenvale Library Branch. Spanish Language Learners come and practice your Spanish speaking skills.", "We meet once a week on Wednesdays at the Edenvale Library Branch. Spanish language learners, come and practice your Spanish-speaking skills."],
      ["Tickets and participation Free.", "Tickets and participation are free."],
      ["on a first come, first basis.", "on a first-come, first-served basis."],
      ["Registration is Required.", "Registration is required."],
      ["Acepta pagos faciles, seguros y modernos para tu negocio. Configura tus metodos de pago; Conoce las opciones mas populares; Elige la mejor solucion para tu negocio; Tips de seguridad y buenas practicas.", "Acepta pagos fáciles, seguros y modernos para tu negocio. Configura tus métodos de pago, conoce las opciones más populares y elige la mejor solución para tu negocio. Tips de seguridad y buenas prácticas."],
      ["days before program date.", "days before the program date."],
      [
        "Want to try to create something and print it into reality? Come join the Alum Rock 3D Printing Club! " +
          "We meet once a month to use Tinkercad and our imaginations to design and print objects using our 3D printer.",
        "The Alum Rock 3D Printing Club meets monthly. Use Tinkercad to design an object and print it on the library's 3D printer.",
      ],
      [
        /Staff will (?:be on hand to )?demonstrate Tinkercad and OrcaSlicer and help (?:with designing and slicing objects|you design and slice your model)\./g,
        "Staff will demonstrate Tinkercad and OrcaSlicer. They'll help you design and slice your model.",
      ],
      [
        "Depending on attendance, your print may not be ready for pickup on the day of the meeting. All objects will be " +
          "printed in PLA filament.",
        "Your print may not be ready for pickup that day, depending on how many people attend. All prints use PLA filament.",
      ],
      [
        /Spaces are limited, so registration is recommended as soon as possible\. Registration will open (seven|\d+) days before the program date\./g,
        "Registration opens $1 days before the program. The library recommends signing up early because space is limited.",
      ],
      [
        "If you are waitlisted, we may introduce additional sessions depending on demand. Waitlisted patrons will be emailed. Please keep an eye on your email for openings.",
        "The library may add sessions depending on demand. If you're on the waitlist, the library will email you about openings.",
      ],
      [/(\b\d+ minutes) Movie trailer:/g, "$1. Movie trailer:"],
      [/(Movie trailer: https?:\/\/\S*[^\s.!?]) (?=Free\.)/g, "$1. "],
      ["Do you want to demonstrate your skills, or just want to learn the basics?", "Do you want to demonstrate your skills or just learn the basics?"],
      ["3D Design and 3D Printing", "3D design and 3D printing"],
      ["Only 1 print per person and only 1 print per family/household per month.", "The limit is 1 print per person and 1 print per family or household per month."],
      ["No weapons or items that could be construed as a weapon will be accepted for print.", "No weapons or items that could be construed as weapons will be accepted for printing."],
      ["Phhs Game & App Makers Club", "PHHS Game & App Makers Club"],
      ["a Chromatography Experiment.", "a chromatography experiment."],
      ["Dray on a strip of coffee filter", "Draw on a strip of coffee filter"],
      ["and Up Free. In-Person Registration Required.", "and up. Free. In-person registration required."],
      ["prior to start of program at information desk.", "prior to the start of the program at the information desk."],
      ["Users of all skill-levels welcome!", "Users of all skill levels are welcome!"],
      ["how to submit a service request or complain;", "how to submit a service request or submit a complaint;"],
      ["Para mas informacion:", "Para más información:"],
      ["bit. Ly/CE Tenant", "bit.ly/CETenant"],
      ["hearing some instruments performed live and then see the new exhibit", "hearing some instruments played live and then seeing the new exhibit"],
      ["Program is for children 5 and up and family members interested in South Asian music.", "The program is for children 5 and up and family members interested in South Asian music."],
      ["the sound of the instruments performed in Afghanistan", "the sound of the instruments played in Afghanistan"],
      ["instruments passed down from generations, which are still performed around the Bay Area.", "instruments passed down through generations, which are still played around the Bay Area."],
      [
        "Each exhibit will have a QR code that allows participants to listen to the sound of the instruments played in ",
        "Scan a QR code to hear instruments played in ",
      ],
      [
        "They include stringed, wind, and percussion instruments passed down through generations, which are still played around the Bay Area.",
        "These stringed, wind, and percussion instruments have been passed down through generations and are still played around the Bay Area.",
      ],
      ["How to Register Visit the OneInMath website", "How to register: Visit the OneInMath website"],
      ["How to register: Visit the OneInMath website to register.", "Register on the OneInMath website."],
      ["Personal designs must be in. Stl format", "Personal designs must be in .stl format"],
      [/(\bsend an email to [\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}) (?=This program is generously sponsored\b)/g, "$1. "],
      [/(\bThis program is generously sponsored by the Friends of the Almaden Branch Library)$/g, "$1."],
      ["Listen to a stories about hats", "Listen to stories about hats"],
      ["About the Presenter Rochelle Rabouin", "About the presenter: Rochelle Rabouin"],
      ["educational based programs", "education-based programs"],
      ["interaction with Srushti who has been trained", "interaction with Srushti, who has been trained"],
      [/No registration required,$/g, "No registration required."],
      [/(closing on [A-Z][a-z]+ \d{1,2}, \d{4}) (?=The exhibit is brought to you\b)/g, "$1. "],
      [
        /Come and enjoy this exhibit,? which starts on ([A-Z][a-z]+ \d{1,2}, \d{4}), (?:closing on|and closes on) ([A-Z][a-z]+ \d{1,2}, \d{4})\./g,
        "The exhibit runs from $1, through $2.",
      ],
      ["Bhutan, India, Maldives, Nepal", "Bhutan, India, the Maldives, Nepal"],
      [
        "The exhibit is brought to you by the South Asians in Silicon Valley initiative at the SJSU King Library. Through this unique initiative, the SJSU King Library records, preserves, and shares",
        "The South Asians in Silicon Valley initiative at the SJSU King Library presents the exhibit. The initiative records, preserves, and shares",
      ],
      ["Vietnamese Language Learners are welcome to join us and practice your Vietnamese speaking skills.", "Vietnamese language learners are welcome to join us and practice their Vietnamese-speaking skills."],
      ["Please Bring Your Own Bags.", "Please bring your own bags."],
      ["Only Cash And Checks Are Accepted.", "Only cash and checks are accepted."],
      ["Pre-sale for Members Only", "Pre-sale for members only"],
      ["Saturday, NOV.", "Saturday, Nov."],
      ["Sunday Bag Sale, NOV.", "Sunday bag sale, Nov."],
      [/\b((?:Saturday|Sunday bag sale), Nov\. \d{1,2}) (?=\d{1,2}:\d{2} [AP]M)/g, "$1: "],
      [/(\(Friends sign-ups accepted at the door\)) (?=\d{1,2}:\d{2} [AP]M)/g, "$1; "],
      [/([AP]M) Prices as marked\./g, "$1: Prices as marked."],
      [/(\$\d+(?:\.\d{2})?)\/grocery-size bag/g, "$1 per grocery-size bag"],
      [/([AP]M) (?=\$\d+(?:\.\d{2})? per grocery-size bag\b)/g, "$1: "],
      ["(price adjusted for larger bags) Free.", "(price adjusted for larger bags). Free."],
      ["for pick up later.", "for pickup later."],
      ["Classes are on the second Saturday of the month, except in June and October, when it will be on the third Saturday.", "Classes are on the second Saturday of the month, except in June and October, when they will be on the third Saturday."],
      ["No experience necessary, participants", "No experience necessary; participants"],
      ["One ticket per participant, helpers/spectators do not", "One ticket per participant; helpers/spectators do not"],
      [/(\((?:negative space \+ combining shapes|scribble tool \+ rotation|alignment \+ supports|importing and editing outside designs|hinges \+ print in place|2D to 3D conversion)\)) (?=(?:June|July|August|September|October|December) \d{1,2} - )/g, "$1; "],
      ["Lithophanes November", "Lithophanes; November"],
      ["(codeblocks for generating designs) Appropriate for ages", "(codeblocks for generating designs). Appropriate for ages"],
      ["suitable for children in K-3rd grade", "suitable for children in grades K-3"],
      ["Join Uc Master Gardeners", "Join UC Master Gardeners"],
      ["Centerpieces. - no talk in December -.", "Centerpieces. No talk in December."],
      ["Mt Pleasant Neighborhood Library", "Mt. Pleasant Neighborhood Library"],
      ["shibori/resist-dyed art work", "shibori/resist-dyed artwork"],
      ["Please Note: This Is First-come, first-served Basis.", "Please note: Admission is on a first-come, first-served basis."],
      ["For Teens and Adults, space limited to", "This workshop is for teens and adults. Space is limited to"],
      ["their terrarium/aquariums home", "their terrariums/aquariums home"],
      [/Free, Tickets to Participate at Info Desk at (\d{1,2}(?::\d{2})? [AP]M)(?=$| [A-Z])/g, "Free. Tickets to participate are available at the information desk at $1."],
      ["you are invited at the Village Square Branch Library", "you are invited to the Village Square Branch Library"],
      ["at the beginners and intermediate levels", "at the beginner and intermediate levels"],
      ["experienced ELL Teacher.", "experienced ELL teacher."],
      [/(Recommended for ages \d+-\d+\. Free\. Registration) Required\./g, "$1 required."],
      ["The Heartfulness Institute each Saturday.", "The Heartfulness Institute, each Saturday."],
      ["Heartfulness certified instructor", "Heartfulness-certified instructor"],
      ["all NEW participants", "all new participants"],
      [
        "Please note that all new participants will need to complete the Exercise Waiver in order to be able to participate. The Exercise Waiver must be completed before your first day of participation. Exercise Waivers will be provided at each meeting.",
        "New participants must complete the Exercise Waiver before their first day in the program. Waivers are available at each meeting.",
      ],
      ["pen marks, etc; Book cover cleaning", "pen marks, etc.; Book cover cleaning"],
      [/(\d+ min) Meet & greet (\d+ min) Yoga and Pranayama (\([^)]*\)) (\d+ min) posture change break (\d+ min) Heartfulness Relaxation & Meditation (\([^)]*\)) This program/g, "$1: Meet & greet; $2: Yoga and Pranayama $3; $4: posture change break; $5: Heartfulness Relaxation & Meditation $6. This program"],
      [". *Drop-ins are accepted.", ". Drop-ins are accepted."],
      [". *This program is conducted in collaboration", ". This program is conducted in collaboration"],
      [/\bPlease Bring Your Own Bags\.?$/g, "Please bring your own bags."],
      ["make pine cone turkeys, for Thanksgiving.", "make pine cone turkeys for Thanksgiving."],
      ["Please Join us at the", "Please join us at the"],
      ["Please note, this is not a tutoring session.", "Please note: this is not a tutoring session."],
      ["Children and Families will enjoy stories and music that encourages plays and exploration, all in Persian language.", "Children and families will enjoy stories and music that encourage play and exploration, all in the Persian language."],
      ["Celebrate the Fall season", "Celebrate the fall season"],
      ["Crafts, Board games, Bingo - lots of fun", "Crafts, board games, bingo - lots of fun"],
      ["No registration required This program", "No registration required. This program"],
      ['a "book club" style program', "a book-club-style program"],
      ["action packed experience", "action-packed experience"],
      ["Each month discover", "Each month, discover"],
      [/Games of the Month Titles subject to change at staff discretion (November - [^.]+?) (December - [^.]+?)(?:\.|$)/g, "Games of the month (titles subject to change at staff discretion): $1; $2."],
      [/\bhotspot\/(?:Wifi|Wi-Fi)\b/g, "hotspot / Wi-Fi"],
      ["Chromebooks/computadoras", "Chromebooks / computadoras"],
      ["El personal de la biblioteca o un voluntario estarán allí", "El personal de la biblioteca o un voluntario estará allí"],
      ["sizes from XS-XL", "sizes from XS to XL"],
      [/(\b\d{1,2}:\d{2} (?:AM|PM) - \d{1,2}:\d{2} (?:AM|PM)) (students only|solo estudiantes);/g, "$1: $2;"],
      [/(\b\d{1,2}:\d{2} (?:AM|PM) - \d{1,2}:\d{2} (?:AM|PM)) is open to everyone!/g, "$1: open to everyone!"],
      [/(\b\d{1,2}:\d{2} (?:AM|PM) - \d{1,2}:\d{2} (?:AM|PM)) abierto a todos!/g, "$1: abierto a todos."],
      ["take public transportations.", "take public transportation."],
      ["No registrations required.", "No registration required."],
      ["Park for Free (first", "Park for free (first"],
      ["distances (ptich)", "distances (pitch)"],
      ["with less turns.", "with fewer turns."],
      [/(^|[.!?]\s)Program is recommended for patrons (\d+-\d+)\./g, "$1The program is recommended for patrons ages $2."],
      ["first-come, first-served; capacities limited.", "first-come, first-served; capacity is limited."],
      ["Monthly meet up with tea and biscuits.", "Monthly meetup with tea and biscuits."],
      [
        /Monthly meetup with tea and biscuits\. All are welcome to BYOC \(Bring Your Own Cup\)\. We'll have paper cups available also\. Refreshments are subject to limitation\./gi,
        "This monthly meetup serves tea and biscuits. You're welcome to bring your own cup. Paper cups will also be available. Refreshments are limited.",
      ],
      ["every Second Friday of each month.", "every second Friday of each month."],
      [/click "Sign Me Up" under Almaden Branch Library$/g, "$&."],
      ["learn fundamentals for photo editing.", "learn the fundamentals of photo editing."],
      [/\bApple pencils\b/g, "Apple Pencils"],
      ["This Bridge program", "This bridge program"],
      ["on the second Thursday January through November.", "on the second Thursday of each month from January through November."],
      ["Note: No session on 3rd Thursday of the month.", "Note: No session on the 3rd Thursday of the month."],
      ["Performer Biography Daniel Barash,", "Performer Biography: Daniel Barash,"],
      ["passionate about Bridge", "passionate about bridge"],
      ["fellow Bridge enthusiasts", "fellow bridge enthusiasts"],
      ["familiar with Bridge terminology", "familiar with bridge terminology"],
      ["This week in celebration of Native American Heritage Month,", "This week, in celebration of Native American Heritage Month,"],
      ["John Herrington who is the first enrolled citizen", "John Herrington, who is the first enrolled citizen"],
      [/\b(To register, please call [\d+(). -]+(?: during library open hours)? or email [\w.%+-]+@[\w.-]+\.[a-z]{2,})(?=$| [A-Z])/g, "$1."],
      ["introductory session with a Librarian.", "introductory session with a librarian."],
      ["one-on-one time with the Librarian for", "one-on-one time with the librarian for"],
      ["a job description they are interested in applying for.", "a job description for a position they are interested in applying for."],
      ["Do you have pile of clothing", "Do you have a pile of clothing"],
      ["Limited colors of thread, fabric scraps, and buttons available.", "A limited selection of thread colors, fabric scraps, and buttons is available."],
      [
        /Bring in (\d+)[-–](\d+) items of clothing you would like to mend, and receive hands-on sewing instruction\. Alterations & Mending: replace buttons; fix tears or holes; shorten hems; cover stains; & more\./g,
        "Bring $1–$2 items of clothing to mend and get hands-on sewing instruction. The workshop covers repairs such as replacing buttons, fixing tears or holes, shortening hems, and covering stains.",
      ],
      [/Must arrive no later than (\d+) minutes late\./g, "Must arrive no more than $1 minutes late."],
      [
        /Details and Requirements: Must be able to commit to the full session; Anyone under the age of (\d+) must volunteer alongside a parent\/guardian; No experience or special skills necessary; Training and supplies will be provided?; Must arrive no more than (\d+) minutes late\./g,
        "Volunteers must commit to the full session. Anyone under $1 must volunteer with a parent or guardian. No experience or special skills are required. The library provides training and supplies. Arrive no later than $2 minutes after the session starts.",
      ],
      // Remove the paired display markup, preserving the entire HICAP notice.
      [/\*\* (HICAP Counselors [^*]+?) \*\*/g, "$1"],
      ["So are we, come explore with us!", "So are we! Come explore with us!"],
      ["In this drop-in session visitors", "In this drop-in session, visitors"],
      ["and checkout some objects", "and check out some objects"],
      ["this program is intended as an explorative demo, we will", "this program is intended as an explorative demo; we will"],
      [
        "This program will be presented in English. " +
          "Please note: this program is intended as an explorative demo; we will not be printing personal files or teaching how to make files.",
        "This program will be presented in English. This demonstration excludes printing personal files and teaching participants how to create files.",
      ],
      ["Demostración y exhibición de impresión 3D ¿Te interesa", "Demostración y exhibición de impresión 3D: ¿Te interesa"],
      ["Come try Swift Playground!", "Come try Swift Playgrounds!"],
      [/\bi OS\b/g, "iOS"],
      [/\bmac OS\b/g, "macOS"],
      ["iPads will be provided however, but they are limited.", "iPads will be provided, but they are limited."],
      ["Programación con Swift Playgrounds ¿Buscas", "Programación con Swift Playgrounds: ¿Buscas"],
      ["Training and supplies will be provide;", "Training and supplies will be provided;"],
      ["put it altogether with play songs.", "put it all together by playing songs."],
      ["Get into the Holiday spirit", "Get into the holiday spirit"],
      ["some Holiday-inspired songs on the Ukulele!", "some holiday-inspired songs on the ukulele!"],
      [/(\d+-hour) Ukulele lessons\./g, "$1 ukulele lessons."],
      [/(Recommended for ages \d+ and) Up\. Free\. Registration Required\./g, "$1 up. Free. Registration required."],
      ["the basics of using sewing machine!", "the basics of using a sewing machine!"],
      ["PLA - filament color at the discretion", "PLA - filament color is at the discretion"],
      [
        "All designs are printed in a single color of PLA - filament color is at the discretion of the program lead.",
        "All designs are printed in one PLA filament color chosen by the program lead.",
      ],
      ["some adult only craft time.", "some adult-only craft time."],
      ["reading of Hello, Universe where patrons will", "reading of Hello, Universe. Patrons will"],
      [/Sessions take place every (\d+(?:st|nd|rd|th) and \d+(?:st|nd|rd|th) (?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)s)\./g, "Sessions take place on the $1."],
      ["This program generously sponsored by", "This program is generously sponsored by"],
      ["Food Crafting is a thing", "Food crafting is a thing"],
      ["November's Recipe is: Miniature Fruit Pies!", "November's recipe is miniature fruit pies!"],
      ["Who doesn't love a sweet, fruity treat in honor of the holiday season, or whenever you want.", "Who doesn't love a sweet, fruity treat in honor of the holiday season, or whenever you want?"],
      ["Free Program.", "Free program."],
      ["Middle and High School students welcome.", "Middle and high school students welcome."],
      ["such as: 2 Sewing Machines; Cricut Explore Air 2; Cricut Maker; Cricut Easy Press.", "such as 2 sewing machines, a Cricut Explore Air 2, a Cricut Maker, and a Cricut Easy Press."],
      ["learning about rangoli then making art", "learning about rangoli, then making art"],
      [/\bjoin us the ((?:first|second|third|fourth|fifth|last) (?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)) every month\b/g, "join us on the $1 of every month"],
      ["Byoc (Bring Your Own Cup)", "BYOC (Bring Your Own Cup)"],
      ["someone on the waiting lists.", "someone on the waiting list."],
      [
        "This month, we'll make a festive Christmas centerpiece. All supplies will be provided. Note: This program is for adults aged 18 and up. Please do not bring children with you. If you do, we will request that the children wait outside the room. " +
          "Please arrive on time. If you arrive more than 15 minutes late, your spot might be given to someone else. " +
          "If you cannot make it, please cancel your registration or email me as soon as possible so your spot can be given to someone on the waiting list. Registration required. For adults 18 and up only.",
        "This month, we'll make a festive Christmas centerpiece. All supplies are provided. The program is for adults 18 and up. Please do not bring children. Children who come along will be asked to wait outside the room. " +
          "Please arrive on time. If you arrive more than 15 minutes late, your spot may go to someone else. " +
          "If you cannot attend, please cancel your registration or email the contact listed on the library's event page as soon as possible so someone on the waiting list can take your spot. Registration is required.",
      ],
      ["special STEM themed programs", "special STEM-themed programs"],
      ["their Science, Tech, Engineering, or Math skills", "their science, tech, engineering, or math skills"],
      ["please check website frequently for updates or call at", "please check the website frequently for updates or call us at"],
      ["and Up Free. No registration required.", "and up. Free. No registration required."],
      ["interaction with Grant who has been trained", "interaction with Grant, who has been trained"],
      ["BY Appointment Only Do you need help", "By appointment only. Do you need help"],
      ["Registration Required. Availibility IS NOT Guaranteed.", "Registration required. Availability is not guaranteed."],
      [/\b(For more information or to make an appointment, please call the branch at \(\d{3}\) \d{3}-\d{4} or email [\w.+-]+@[\w.-]+\.[A-Za-z]{2,})(?=$| [A-Z])/g, "$1."],
      ["English speaking & conversation skills", "English-speaking & conversation skills"],
      ["English speaking skills are welcome!", "English-speaking skills are welcome!"],
      [/^(Berryessa Branch Library presents .*?)practice their English-speaking & conversation skills used in everyday settings\. All levels of English-speaking skills are welcome!/g, "$1practice speaking English in everyday situations. Learners of all levels are welcome!"],
      ["Join us for Winter playdates", "Join us for winter playdates"],
      ["Join us every Wednesday for weekly playdates.", "Join us for playdates every Wednesday."],
      [
        "Kids get to practice early social skills like sharing, taking turns, imitation of play, and joint attention while caregivers get a chance to connect.",
        "Children can practice sharing, taking turns, imitating others at play, and focusing together on an activity. Caregivers get a chance to connect.",
      ],
      ["such as: Printing; Using email; Connecting to Wi-Fi; Creating documents; Accessing library resources", "such as printing, using email, connecting to Wi-Fi, creating documents, and accessing library resources"],
      [
        "your tech dilemmas such as setting up an email account and sending an email, web searches, printing, etc.",
        "common tasks such as setting up an email account, sending email, searching the web, and printing.",
      ],
      ["A casual beginner-friendly introduction to crocheting.", "A casual, beginner-friendly introduction to crocheting."],
      ["Each week will build on the previous week as participants work towards creating a project.", "Each week builds on the last as participants work on a project."],
      ["We will practice: Vocabulary for everyday activities; Listening Skills; Reading Skills; Speaking Skills.", "We will practice vocabulary for everyday activities, listening skills, reading skills, and speaking skills."],
      ["our WEE Love ART program", "our Wee Love Art program"],
      ["our Wee Love ART program", "our Wee Love Art program"],
      [/\bLight refreshments and (\$\d+(?:,\d{3})*(?:\.\d{2})?) gift card will be raffled\./g, "Light refreshments and a $1 gift card will be raffled."],
      [/\bNovember (\d{1,2}): Reduciendo Nuestro Impacto Ambiental\./g, "Noviembre $1: Reduciendo Nuestro Impacto Ambiental."],
      ["Our in-person meet up plans", "Our in-person meetup plans"],
      ["a lively kids' Zumba-style inspired class", "a lively kids' Zumba-inspired class"],
      ["start with warm-up songs then transition", "start with warm-up songs, then transition"],
      [/\bziploc bag\b/g, "Ziploc bag"],
      ["This program is perfect for children of all ages, a wonderful opportunity for families", "This program is perfect for children of all ages. It's a wonderful opportunity for families"],
      ["Student can progress at their own pace", "Students can progress at their own pace"],
      ["Request an ADA accommodations for this event.", "Request ADA accommodations for this event."],
      [/\b(To register, please call 408-808-3075 or email sarah\.kishler@sjlibrary\.org)(?=$| [A-Z])/g, "$1."],
      ["interaction with Pearl who has been trained", "interaction with Pearl, who has been trained"],
      [/(The Science & Engineering of El Niño - [A-Za-z]+ \d{1,2}) 2\./g, "$1; 2."],
      [/(Engineering Solutions to Urban Heat - [A-Za-z]+ \d{1,2}) 3\./g, "$1; 3."],
      [/(The Science of Pollution & Filtration - [A-Za-z]+ \d{1,2}) 4\./g, "$1; 4."],
      [/(Investigating Tiny Plastics in Our Environment - [A-Za-z]+ \d{1,2}) Ages:/g, "$1. Ages:"],
      [/\b(Ages:? \d+-\d+) Registration Recommended!/g, "$1. Registration recommended!"],
      ["is not affiliated, sponsored, or endorsed by LEGO Education", "is not affiliated with, sponsored by, or endorsed by LEGO Education"],
      ["We'll provide the supplies, you bring", "We'll provide the supplies; you bring"],
      ["a finished project and better understanding", "a finished project and a better understanding"],
      ["STEAM Sunday: Botellas Sensoriales de Otoño ¡Los mundos de la ciencia y arte se juntan en domingos STEAM.", "STEAM Sunday: Botellas Sensoriales de Otoño. ¡Los mundos de la ciencia y el arte se juntan en los domingos STEAM!"],
      ["¡Nosotros traemos los materiales, ¡tú", "Nosotros traemos los materiales; ¡tú"],
      ["experimentos y creaciones práctica,", "experimentos y creaciones prácticas,"],
      ["ciencia, tecnología, ingeniería, y matemáticas", "ciencia, tecnología, ingeniería y matemáticas"],
      ["super easy to understand, and beginner friendly,", "super easy to understand and beginner-friendly,"],
      [
        "The sessions will be super easy to understand and beginner-friendly, mainly just teaching speech and debate and helping students gain confidence through public speaking.",
        "The sessions are designed for beginners.",
      ],
      SJPL_TICKETS_AND_PARTICIPATION_EDIT,
      [
        /(^|[.!?] )Free, no registration required\.(?= |$)/g,
        "$1Admission is free. No registration is required.",
      ],
      ["Presented by Alicia, who has been practicing yoga for years.", "Alicia, who has practiced yoga for years, leads the class."],
      [/(Recommended for ages \d+-\d+) Free\. Registration Required\./g, "$1. Free. Registration required."],
      ["join us for an family Rock Painting workshop", "join us for a family rock painting workshop"],
      ["Learn the basic design in Tinkercad", "Learn the basics of design in Tinkercad"],
      [
        "Learn the basics of design in Tinkercad and see your creation come to life with our 3D printer! " +
          "Participants will have the opportunity to create a project that will be printed out for pickup later.",
        SJPL_TINKERCAD_PICKUP,
      ],
      [/Recommended ages for (\d+)\+ and older\./g, "Recommended for ages $1+."],
      [/Reminder: Limited Laptops FOR (\d+) Participants\./g, "Reminder: Laptops are available for only $1 participants."],
      [
        /Reminder: Laptops are available for only (\d+) participants\. Participants are welcome to bring their own laptops\./g,
        "The library has laptops for only $1 participants. You can bring your own laptop.",
      ],
      [/Parents must supervise children under (\d+) and younger\./g, "Parents must supervise children under $1."],
      ["funding Almaden library books", "funding Almaden Library books"],
      [/\bLegos\b/g, "LEGOs"],
      ["for Lego Club!", "for LEGO Club!"],
      ["tons of Lego bricks", "tons of LEGO bricks"],
      ["a Lego Challenge!", "a LEGO Challenge!"],
      ["use Tinker CAD and how", "use Tinkercad and how"],
      [
        "Come join us for an introduction to 3D printing and CAD! We will learn how to use Tinkercad and how 3D printing works. There will also be a live demonstration of the 3D printer working.",
        "Get an introduction to 3D printing and computer-aided design (CAD). Learn to use Tinkercad, find out how 3D printing works, and watch a live 3D printer demonstration.",
      ],
      ["Space is limited, no registration is required.", "Space is limited; no registration is required."],
      ["Bellarmine College Preparatory school.", "Bellarmine College Preparatory School."],
      ["high-beginning level ESL course", "high-beginning-level ESL course"],
      [
        SJPL_TECH_MENTOR_LIST + "; how to use the 311 app.",
        SJPL_TECH_MENTOR_EXAMPLES + "navigating the SJPL website and digital resources, and using the 311 app.",
      ],
      [
        SJPL_TECH_MENTOR_LIST + ".",
        SJPL_TECH_MENTOR_EXAMPLES + "and navigating the SJPL website and digital resources.",
      ],
      [
        "Nuestra asistencia de Tech Mentor puede incluir, pero no se limita a: ayuda básica con teléfonos inteligentes, tabletas y computadoras; configurar y usar el correo electrónico; descargar y usar aplicaciones; hacer videollamadas (Zoom, FaceTime, Google Meet, etc.); navegar por internet (conceptos básicos de motores de búsqueda, hacer búsquedas simples, etc.); navegar el sitio web y los recursos digitales de SJPL; cómo usar la aplicación 311.",
        "Un mentor tecnológico puede ayudarte con tareas básicas en teléfonos inteligentes, tabletas y computadoras. Por ejemplo, puede ayudarte a configurar y usar el correo electrónico, descargar y usar aplicaciones, hacer videollamadas con Zoom, FaceTime o Google Meet, navegar por internet, hacer búsquedas sencillas, consultar el sitio web y los recursos digitales de SJPL y usar la aplicación 311.",
      ],
      ["Para hacer una cita, llame al (408) 808-3033 o envíe", "Para hacer una cita, llama al (408) 808-3033 o envía"],
      ["perform many tricks, including: riding a bike", "perform many tricks, including riding a bike"],
      ["building with LEGO Bricks!", "building with LEGO bricks!"],
      ["This event is recommended for children 5 and older.", "This event is recommended for children ages 5 and older."],
      ["Hong Kong style Mahjong", "Hong Kong-style Mahjong"],
      [
        /Registration (?:is )?required\. Drop-ins (?:are )?welcome (?:depending on space|if space is available)\./g,
        "Advance registration is required to reserve a spot. Drop-ins are welcome if space is available.",
      ],
      [/(by the City of San Jos[eé]) no cost to them\b/g, "$1 at no cost to them"],
      ["we meet in-person", "we meet in person"],
      ["to earn service hours for their school/club.", "to earn service hours for their school or club."],
      [
        "(Meeting dates will vary due to room availability and AP/finals/graduation schedules, but we usually meet on first or second Thursdays.)",
        "We usually meet on the first or second Thursday of the month. Dates vary with room availability and AP, finals, and graduation schedules.",
      ],
      [
        "Past meeting activities have included: Teens Reach Officer elections for our chapter, decorating the library, assisting with item donation drives, and teen volunteer parties with games and snacks!",
        "Past meetings have included electing chapter officers, decorating the library, helping with item donation drives, and hosting teen volunteer parties with games and snacks.",
      ],
      [
        "Most of our meetings are online over Zoom with in-person meetings once per quarter.",
        "Most meetings take place on Zoom. The group meets in person once per quarter.",
      ],
      [
        "Free. Snacks provided by the Friends of the Cambrian Branch Library.",
        "The meeting is free. The Friends of the Cambrian Branch Library provide snacks.",
      ],
      ["Snacks available while they last.", "Snacks are available while supplies last."],
      [
        "Teens who attend the meeting will be asked to sign in on a paper log for attendance.",
        "Teens who attend will be asked to sign the paper attendance log.",
      ],
      ["No Registration required.", "No registration required."],
      ["a once a month Reading to Children event.", "a once-a-month Reading to Children event."],
      ["For ages up to 12, and families.", "For ages up to 12 and families."],
      [
        "For ages up to 12 and families. Located in the children's area. Registration encouraged but not required.",
        "The club is open to children up to age 12 and their families. It meets in the children's area. Registration is encouraged but not required.",
      ],
      [
        "For ages up to 12 and families. Located in the children's area.",
        "The club is open to children up to age 12 and their families. It meets in the children's area.",
      ],
      [
        "This is a self-directed program in which all supplies and instructions are made available. A staff member or volunteer will be available for assistance.",
        "Supplies and instructions are provided for this self-directed program. A staff member or volunteer can help if needed.",
      ],
      [
        "Suggested Reads: Origami for the First Time; Origami for Fun! Folding for Fun; Origami Zoo.",
        "The library suggests reading Origami for the First Time, Origami for Fun!, Folding for Fun, and Origami Zoo.",
      ],
      ["Diwali tales brought to life through expressive Indian classical movement, music and rhythms and concludes with a joyful group dance!", "Diwali tales are brought to life through expressive Indian classical movement, music and rhythms, and the program concludes with a joyful group dance!"],
      ["This program is meant for Intermediate or Advanced Level Learners, not for Beginners.", "This program is meant for intermediate or advanced-level learners, not for beginners."],
      ["increase English Language and vocabulary skills.", "increase English language and vocabulary skills."],
      ["assist you with: Accessing Wi-Fi; Using email; Web searches; Understanding your e-reader device; Using our library's e-resources.", "assist you with accessing Wi-Fi; using email; searching the web; understanding your e-reader device; and using our library's e-resources."],
      [
        /Our Tech Mentor volunteer can help you with basic computer issues like:? learning the basics of Microsoft Word and Excel; setting up an email account; using social networking services like Facebook; submitting an online job application[:;] downloading an e-book from the library's web site; and much more!/gi,
        "Our Tech Mentor volunteer can help you learn the basics of Microsoft Word and Excel, set up an email account, and use social networks like Facebook. You can also get help submitting an online job application or downloading an e-book from the library's website, among other tasks.",
      ],
      ["in case of incremental weather/facility issues", "in case of inclement weather or facility issues"],
      ["Children can play in a safe environment in the Rose Garden Library Community Room and parents can connect", "Children can play in a safe environment in the Rose Garden Library Community Room, and parents can connect"],
      ["in the Children's area.)", "in the Children's area)."],
      // The publisher leaves the main room name unfinished. Keep its complete
      // weather fallback without guessing the missing location.
      ["Storytime will be held in the Community (in case of inclement weather or facility issues, storytime will be held in the Children's area).", "In case of inclement weather or facility issues, storytime will be held in the Children's area."],
      [
        /(^|[.!?] )Storytime: (\d{1,2}:\d{2}) ([AP]M) - (\d{1,2}:\d{2}) \3\./g,
        "$1Storytime runs from $2 to $4 $3.",
      ],
      [
        "In case of inclement weather or facility issues, storytime will be held in the Children's area.",
        "If bad weather or facility problems arise, storytime will take place in the children's area.",
      ],
      [/\b(Schedule: Thursdays, \d{1,2}:\d{2} [AP]M - \d{1,2}:\d{2} [AP]M) (?=September:)/g, "$1. "],
      [/\b((?:September|October|November): [\d, ]+) (?=(?:October|November|December):)/g, "$1; "],
      [/\bNovember: (\d+),(\d+)/g, "November: $1, $2"],
      [/\b(December: [\d, ]+) (?=More information coming)/g, "$1. "],
      [
        /More information coming(?:\.{3}|…) More Details: Free! Space is limited [-–] tickets will be available at the desk (\d+) minutes in advance of the program\. All individuals attending must be present to receive their ticket\./g,
        "Admission is free and space is limited. Tickets are available at the desk $1 minutes before the class. Everyone attending must be present to get a ticket.",
      ],
      ["In this dual focused workshop a SJPL Works Business Librarian help you learn", "In this dual-focused workshop, an SJPL Works business librarian helps you learn"],
      ["Interviewing can be very high stress and nerve racking experience.", "Interviewing can be a very high-stress and nerve-racking experience."],
      [
        "In this dual-focused workshop, an SJPL Works business librarian helps you learn interview and networking skills. Interviewing can be a very high-stress and nerve-racking experience. Come learn how to successfully prepare for an interview to land your next position.",
        "An SJPL Works business librarian will share networking tips and show you how to prepare for a job interview.",
      ],
      ["market yourself as a solution to their problem.", "market yourself as a solution to an employer's problem."],
      [
        "gets their job through someone they know, this workshop will discuss how to successfully market yourself as a solution to an employer's problem.",
        "gets their job through someone they know. In this workshop, you'll learn how to explain what you can do for an employer.",
      ],
      [
        /(?:This workshop will discuss how to successfully market yourself as a solution to an employer's problem|In this workshop, you'll learn how to explain what you can do for an employer)\./g,
        "You'll also learn how to explain what you can offer an employer.",
      ],
      ["Hillview library", "Hillview Library"],
      ["Tully library", "Tully Library"],
      ["something else tech related?", "something else tech-related?"],
      ["#dsb Digital Skills Free.", "#dsb Digital Skills: Free."],
      [/(\bthe \d+(?:st|nd|rd|th) and \d+(?:st|nd|rd|th)) Friday(?= in [A-Z][a-z]+:)/g, "$1 Fridays"],
      [/(\bFriday, [A-Z][a-z]+ \d{1,2}(?:st|nd|rd|th)?, \d{1,2}:\d{2} [ap]\.m\. - \d{1,2}:\d{2} [ap]\.m\.)(?= Friday, )/g, "$1;"],
      ["Only one 30-minute appointment per day please.", "Only one 30-minute appointment per day, please."],
      ["verificación de historial laboral, y otros documentos", "verificación de historial laboral y otros documentos"],
      ["celebrating Dia de los Muertos", "celebrating Día de los Muertos"],
      ["a craft where they can create their own Day of the Dead altar and they will be able to try", "a craft where participants can create their own Day of the Dead altar and try"],
      ["Thank you to Felicia and Gustavo who have offered", "Thank you to Felicia and Gustavo, who have offered"],
      [/Hora de cuentos (?=\d{1,2}:\d{2}\b)/g, "Hora de cuentos: "],
      ["middle and high school (6-12 grade) students", "middle and high school students (grades 6-12)"],
      ["If not all claimed registration spots have arrived by 4:30 PM, they will be given to those waiting.", "If registered participants have not arrived by 4:30 PM, their spots will be given to those waiting."],
      ['Small Button Press: 1.25" Large Button Press: 2.25" Picture Size: 1.156" Cut Line: 1.629" Picture Size: 2.063" Cut Line: 2.625"', 'Small Button Press: 1.25"; Large Button Press: 2.25"; Picture Size: 1.156"; Cut Line: 1.629"; Picture Size: 2.063"; Cut Line: 2.625".'],
      [/Sesión 2: Martes, 3 de noviembre, 3:30 - 5:30 PM$/g, "Sesión 2: Martes, 3 de noviembre, 3:30 - 5:30 PM."],
      ["before program starts", "before the program starts"],
      ["Viernes de Juegos en Familia ¿Buscas", "Viernes de Juegos en Familia: ¿Buscas"],
      ["In fact some of these crafts", "In fact, some of these crafts"],
      ["All materials included in each set with instructions.", "All materials are included in each set with instructions."],
      ["Bilingual Family storytime is geared", "Bilingual family storytime is geared"],
      ["invita a todo la familia para participar en actividades de alfabetazión temprana", "invita a toda la familia a participar en actividades de alfabetización temprana"],
      ["juguetes especiales y apropiados para la edad disponible para", "juguetes especiales y apropiados para la edad disponibles para"],
      // Strip only an unfinished suffix. Complete accommodation directions
      // supplied in a later source revision must survive.
      [/\. To request an accommodation under the Americans with Disabilities Act for library-sponsored events, please visit$/g, "."],
      ["Topic list is subject to change", "The topic list is subject to change"],
      ["Floating Drawing & Pepper Experiment Participants", "Floating Drawing & Pepper Experiment. Participants"],
      ["Logic Games Work individually", "Logic Games. Work individually"],
      ["has been Rescheduled for", "has been rescheduled for"],
      ["moved accordingly Sept 1", "moved accordingly. Sept 1"],
      ["Marble Run Fun Harness the", "Marble Run Fun. Harness the"],
      ["Engineering Challenge (please note topic change) In this", "Engineering Challenge (please note topic change). In this"],
      ["Volcanoes (will be rescheduled at a later time) Learn", "Volcanoes (will be rescheduled at a later time). Learn"],
      ["Spike Robotics Code Quest Learn to", "Spike Robotics Code Quest. Learn to"],
      ["Mental Math: Multiplication Children have", "Mental Math: Multiplication. Children have"],
      ["Wind Turbine Engineering In this", "Wind Turbine Engineering. In this"],
      ["Properties of Water (Science from Scientists) Participants", "Properties of Water (Science from Scientists). Participants"],
      ["Oct 27 - TBA Nov 3", "Oct 27 - TBA; Nov 3"],
      ["Aerodynamics Through Paper Planes In this", "Aerodynamics Through Paper Planes. In this"],
      ["concepts of aerodynamics and impact of plane design", "concepts of aerodynamics and the impact of plane design"],
      ["Ozobot Maze Runner Teach your", "Ozobot Maze Runner. Teach your"],
      ["Nov 24 - TBA Dec 1", "Nov 24 - TBA; Dec 1"],
      ["Let's Build Parachutes In this", "Let's Build Parachutes. In this"],
      ["Lego Engineering Challenge In this", "Lego Engineering Challenge. In this"],
      ["cómo: Crea o actualiza tu resumen", "cómo: Crear o actualizar tu resumen"],
      ["; Obtenga ayuda para registrarse en Serv Safe", "; Obtener ayuda para registrarse en Serv Safe"],
      ["formularios de impuestos, etc.) Este es", "formularios de impuestos, etc.). Este es"],
      ["Advice | Information | Referral Social Workers", "Advice | Information | Referral. Social Workers"],
      ["Información | Referencia Este programa", "Información | Referencia. Este programa"],
      ["Advice | Information | Referral.", "Advice, information, and referrals."],
      [
        "Advice, information, and referrals. Social Workers in the Library offers free social service information and referrals*.",
        "The Social Workers in the Library program offers free advice, information about social services, and referrals.*",
      ],
      [
        /(The Social Workers in the Library program offers free advice, information about social services, and referrals\.)\s*\*/g,
        "$1",
      ],
      ["*Disclaimer: SJPL's Social Work in the Library", "Disclaimer: SJPL's Social Work in the Library"],
      ["Asesoramiento | Información | Referencia.", "Asesoramiento, información y referencias."],
      [
        "Este programa ofrece información y referencias de servicios sociales gratuitos.",
        "Este programa ofrece sin costo información y referencias sobre servicios sociales.",
      ],
      [
        "Tư Vấn / Thông Tin / Giới Thiệu Nhân Viên Xã Hội trong Thư Viện",
        "Tư vấn, thông tin và giới thiệu. Nhân Viên Xã Hội trong Thư Viện",
      ],
      ["No Registracion Requerida *Aviso:", "No se requiere registro. *Aviso:"],
      ["recurso que conozcamos y que puede satisfacer", "recurso que conozcamos y que pueda satisfacer"],
      ["*Aviso: El Trabajo Social en la Biblioteca de SJPL", "Aviso: El Trabajo Social en la Biblioteca de SJPL"],
      [
        "Haremos todo lo posible por conectarte con cualquier recurso que conozcamos y que pueda satisfacer tus necesidades.",
        "Haremos todo lo posible por ponerle en contacto con cualquier recurso que conozcamos y que pueda satisfacer sus necesidades.",
      ],
      ["an individual, 15-20 minute tutoring session", "an individual, 15-20-minute tutoring session"],
      ["reaches maximum capacity of 50 participants", "reaches the maximum capacity of 50 participants"],
      ["for kindergarten to 3rd grade students", "for students in kindergarten through 3rd grade"],
      ["and division from one- to four-digit numbers", "and division using one- to four-digit numbers"],
      ["confidence and love for Math in young students", "confidence and a love for math in young students"],
      ["For registration information please visit: oneinmath.com This program", "For registration information, please visit oneinmath.com. This program"],
      ["suitable for children K-3rd grade", "suitable for children in grades K-3"],
      ["Held in children's area.", "Held in the children's area."],
      ["but if you need advice there are", "but if you need advice, there are"],
      ["an elementary-school age audience", "an elementary-school-age audience"],
      ["a.m. - 12:00 pm. Test your English", "a.m. - 12:00 p.m. Test your English"],
      ["- Canceled for Thanksgiving Appropriate for ages", "- Canceled for Thanksgiving. Appropriate for ages"],
      ["Students in Grades 1–3 Recommended for students", "Students in Grades 1–3. Recommended for students"],
      ["– May 28, 2027 Space is limited,", "– May 28, 2027. Space is limited,"],
      ["Ayuda de lectura Gratis para estudiantes de 1.º a 3.º grado Recomendado para estudiantes", "Ayuda de lectura gratis para estudiantes de 1.º a 3.º grado. Recomendado para estudiantes"],
      ["de mayo de 2027 El espacio es", "de mayo de 2027. El espacio es"],
      ["línea — ¡Es Gratis! Hỗ trợ đọc", "línea — ¡Es gratis! Hỗ trợ đọc"],
      ["học sinh lớp 1–3 Khuyến khích dành", "học sinh lớp 1–3. Khuyến khích dành"],
      ["tháng 5 năm 2027 Số lượng chỗ", "tháng 5 năm 2027. Số lượng chỗ"],
      ["biblioteca; Teléfono móvil; Busca en internet. Este", "biblioteca; Teléfono móvil; Buscar en internet. Este"],
      ["to brush up your computer skills?", "to brush up on your computer skills?"],
      ["para usar dispositivos digitales Voluntaria de biblioteca te brindará", "para usar dispositivos digitales. Una voluntaria de la biblioteca te brindará"],
      ["ayudarte! Ofrecemos asistencia Gratuita en: Creación de", "ayudarte! Ofrecemos asistencia gratuita en: Creación de"],
      ["Languages. Use this e Resource for free with", "Languages. Use this e-resource for free with"],
      ["Rebecca Quan at: Rebecca.quan@sjlibrary.org Có cô chú", "Rebecca Quan at: Rebecca.quan@sjlibrary.org. Có cô chú"],
      ["cô Rebecca Quan: rebecca.quan@sjlibrary.org Hosted by Evergreen", "cô Rebecca Quan: rebecca.quan@sjlibrary.org. Hosted by Evergreen"],
      ["Estudiantes Hispanos de ESL Acompáñenos a este", "Estudiantes Hispanos de ESL: Acompáñenos a este"],
      ["Este programa es Gratuito. Es necesario registrarse.", "Este programa es gratuito. Es necesario registrarse."],
      ["- Canceled for Thanksgiving Recommended for ages", "- Canceled for Thanksgiving. Recommended for ages"],
      ["tijera con Swift Playgrounds ¡Crea tu propio", "tijera con Swift Playgrounds: ¡Crea tu propio"],
      ["3 a 4:30 horas 'Todos pueden programar'", "3 a 4:30 horas. 'Todos pueden programar'"],
      ["thể về sớm. Yêu cầu các phương tiện cho ADA", "thể về sớm."],
      ["their own Halloween Glitter Globe Craft. Please note that", "their own Halloween glitter globe craft. Please note that"],
      ["(This is a drop in activity, or a grab and go craft.) The craft", "(This is a drop-in activity or a grab-and-go craft.) The craft"],
      ["photo. Size: 2 1/2\" Material: Includes self-adhesive", "photo. Size: 2 1/2\". Material: Includes self-adhesive"],
      ["（ELL） （ELL） (ADA) Join us for", "Join us for"],
      ["Starts: August 15, 2026 Meets: Saturdays; Instructor: Annalisa Hernandez Free. Aprende lectura,", "Starts: August 15, 2026; Meets: Saturdays; Instructor: Annalisa Hernandez. Free. Aprende lectura,"],
      ["de agosto de 2026 Días: sábados Instructora: Annalisa Hernández Gratis.", "de agosto de 2026; Días: sábados; Instructora: Annalisa Hernández. Gratis."],
      ["October – Cardboard Nicho Recommended items to", "October – Cardboard Nicho. Recommended items to"],
      ["Embossing Aluminum Food Charms Recommended items to bring: colorful sharpies • December – Felt and Beaded Patches Recommended items to", "Embossing Aluminum Food Charms. Recommended items to bring: colorful Sharpies. • December – Felt and Beaded Patches. Recommended items to"],
      ["– Nicho de cartón Materiales recomendados para", "– Nicho de cartón. Materiales recomendados para"],
      ["de aluminio con relieve Artículos recomendados para", "de aluminio con relieve. Artículos recomendados para"],
      ["es tu comida reconfortante • Diciembre –", "es tu comida reconfortante. • Diciembre –"],
      ["de fieltro y cuentas Artículos recomendados para", "de fieltro y cuentas. Artículos recomendados para"],
      ["11:00 - 12:30 PM Sesión 2: Martes,", "11:00 - 12:30 PM; Sesión 2: Martes,"],
      ["Native American Heritage month themed storytime. Storytime is", "Native American Heritage Month-themed storytime. Storytime is"],
      ["program participant capacity reached. Sessions are", "program participant capacity is reached. Sessions are"],
      ["15 minutes. (A little longer session may", "15 minutes. (A slightly longer session may"],
      ["are no other participants). Participants can also", "are no other participants.) Participants can also"],
      ["intended as an hour long tutoring session.)", "intended as an hour-long tutoring session.)"],
      ["not yet walking confidently, and their caregivers.", "not yet walking confidently and their caregivers."],
      ["of each month. Free, no registration is required.", "of each month. Free. No registration is required."],
      ["ESL course is Free! ESL 501 Reading", "ESL course is free! ESL 501 Reading"],
      [
        /(?:Do you want to build your English language skills and your confidence\? )?This beginning non-credit ESL course is free[.!] ESL 501 Reading & Writing 1\. What will you learn in this class\? This is a non-credit, high-beginning-level integrated ESL skills course emphasizing basic reading, writing, grammar, and vocabulary\./g,
        "ESL 501 Reading & Writing 1 is a free, noncredit course for high-beginning English learners. It focuses on basic reading, writing, grammar, and vocabulary.",
      ],
      [
        /(and read simplified material\.) Course Information: Starts: ([^;]+, \d{4}); Ends: ([^;]+, \d{4}); Meeting Days: ([^;]+); Time: (\d{1,2}:\d{2} [AP]M) [–-] (\d{1,2}:\d{2} [AP]M); Instructor: ([^;]+?)\.(?= Before the classes start,)/g,
        "$1 The course runs from $2, through $3. Classes meet $4 from $5 to $6. The instructor is $7.",
      ],
      [
        "Before the classes start, you must complete a Guided Self-Placement (GSP). This is not a test—it's simply an assessment to help us place you in the most appropriate ESL class based on your current English level. We will assist you with the application and registration process in person at the Edenvale Branch Library.",
        "Complete the Guided Self-Placement assessment before classes start. It helps the college place you in a class for your English level. Get help applying and registering in person at Edenvale Branch Library.",
      ],
      [
        /(?:Build your English language skills and your confidence\. )?Develop your English language skills by practicing speaking, listening, reading, writing, vocabulary, pronunciation, and grammar\. ESL 501 Reading & Writing 1 is a free, noncredit course for high-beginning English learners\. It focuses on basic reading, writing, grammar, and vocabulary\./g,
        "ESL 501 Reading & Writing 1 is a free, noncredit course for learners at the high-beginning English level. It focuses on basic reading, writing, grammar, and vocabulary, with practice in speaking, listening, and pronunciation.",
      ],
      [
        "Students will learn to comprehend frequently used words in context, use learned phrases and sentences to express ideas in basic writing, understand basic grammar structures, and read simplified material.",
        "Students learn the meanings of common words in context, express ideas in writing using familiar phrases and sentences, understand basic grammar structures, and read simplified texts.",
      ],
      ["Seniors interested in learning the basics or need a refresher of how to play Chinese Mahjong are welcome to", "Seniors who are interested in learning the basics of Chinese Mahjong or need a refresher are welcome to"],
      ["will also learn strategy and strengthen communications and sense of community.", "will also learn strategy, strengthen communication skills, and build a sense of community."],
      ["time. Those on waitlist will be considered for no show spots. Late arrivals", "time. Those on the waitlist will be considered for no-show spots. Late arrivals"],
      ["letter. No registration required Parking validation for", "letter. No registration required. Parking validation for"],
      ["the program. E-newsletter signup: Get the inside", "the program. E-newsletter Signup: Get the inside"],
      ["Calling all K-Pop fans, ages 5-17.", "Calling all K-Pop fans ages 5-17."],
      [
        "Join Vi who has years of experience doing and teaching others. It will be a fun cultural enrichment exercise for all that join.",
        "Learn with Vi, who has years of experience dancing and teaching.",
      ],
      [
        "Parent/legal guardian will be required to sign an Exercise Program Waiver form. Forms will be available at the Information Desk 2 days before the event and before the program begins. Must submit when they attend the program.",
        "A parent or legal guardian must sign the Exercise Program Waiver. Forms are available at the Information Desk 2 days before the event and before class starts. Bring the signed form to class.",
      ],
      [
        "Parents/guardians, are welcome to stay in the back of the room, but not required if their child knows how to contact them in case of an emergency.",
        "Parents and guardians are welcome to stay in the back of the room. They may leave if their child knows how to reach them in an emergency.",
      ],
      ["Storytime: 12:30–1 p.m. Stay & Play 1–1:30 p.m.", "Storytime runs from 12:30 to 1 p.m. Stay & Play runs from 1 to 1:30 p.m."],
      [
        "to crochet or knit (or embroider or tat or...) and chat with other crafters making things with yarn. All hand needle crafts welcome.",
        "for crochet, knitting, embroidery, tatting, and conversation with other crafters. All hand needlecrafts are welcome.",
      ],
      ["With LEGO and Duplo bricks,", "With LEGO and DUPLO bricks,"],
      [
        "Hooks, yarn, and basic supplies provided while supplies last.",
        "Hooks, yarn, and other basic supplies are available while they last.",
      ],
      ["and why they would, or wouldn't, recommend it to others.", "and whether they'd recommend it to others and why."],
      [
        "Join our group and read in silence with others in our cozy fireplace/magazine area. Bring your own book and quiet snacks, or select one from our collection here at the Vineland Library. After an hour of quiet reading, everyone can share what they are reading with the group and whether they'd recommend it to others and why.",
        "Read quietly with the group in the fireplace and magazine area. Bring your own book or pick one from Vineland Library's collection. Quiet snacks are welcome. After an hour of quiet reading, you can tell the group what you're reading, whether you'd recommend it, and why.",
      ],
      ["at the program. E Newsletter Signup: Get the", "at the program. E-newsletter Signup: Get the"],
      ["for our monthly e Newsletter, highlighting the latest", "for our monthly e-newsletter, highlighting the latest"],
      ["This program is in-person at Educational Park", "This program is held in person at Educational Park"],
      ["of each session include: Learn basic cooking skills and processes; Food information literacy; Enjoy cooking food with", "of each session include learning basic cooking skills and processes, developing food information literacy, and enjoying cooking food with"],
      ["with our reading Volunteer. Kids are also", "with our reading volunteer. Kids are also"],
      ["interview. No registration required #sjplworkscareer", "interview. No registration required. #sjplworkscareer"],
      ["interaction with our volunteer and it will be held", "interaction with our volunteer. The program will be held"],
      ["Read to Children sign, within the Children's", "Read to Children sign within the Children's"],
      [
        "Children will enjoy a small group interaction with our volunteer. The program will be held under the Read to Children sign within the Children's Area.",
        "A volunteer reads to a small group under the Read to Children sign in the Children's Area.",
      ],
      [
        "Groups larger than 10, please contact us before joining as space and seating are limited.",
        "Space and seating are limited. If you're bringing a group of more than 10, contact the library before coming.",
      ],
      [
        /^Family Storytime is designed to accommodate a mix of ages and invites the entire family to participate in early literacy activities such as stories, songs, rhymes, fingerplays, and movement activities\. Storytime is a fun and interactive experience for the whole family that promotes the joys of reading and learning\./g,
        "Families can enjoy stories, songs, rhymes, fingerplays, and movement that build early literacy skills for children of different ages.",
      ],
      [
        "Storytime A begins at 11 a.m. For those who want a quieter experience, Storytime B at 11:45 a.m. is recommended. Both are identical in content.",
        "Storytime A starts at 11 a.m. and Storytime B starts at 11:45 a.m. Both sessions have the same content. The library recommends Storytime B for families who prefer a quieter session.",
      ],
      [
        /^Do you need help using a computer or one of our e-resources\? Want to set up an email account\? Get some one-on-one computer help with our Tech Mentor volunteer! Our Tech Mentor volunteer will do their best to assist you with (?:common tasks such as setting up an email account, sending email, searching the web, and printing|your tech dilemmas such as setting up an email account and sending an email, web searches, printing, etc)\./g,
        "A volunteer Tech Mentor can help one-on-one with computers and library e-resources. Examples include setting up an email account, sending email, searching the web, and printing.",
      ],
      [
        "Practice and improve your English-speaking skills in a group setting with a volunteer facilitator, discussing a variety of topics. A basic understanding of English is required. The purpose of this group is to help learners practice speaking and build confidence and comfort when communicating in English.",
        "Build confidence speaking English by discussing a variety of topics in a group led by a volunteer facilitator. A basic understanding of English is required.",
      ],
      [
        /^Storytime is designed to accommodate a mix of ages and invites the entire family to participate in early literacy activities such as stories, songs, rhymes, fingerplays, and movement activities\. Storytime is a fun and interactive experience for the whole family that promotes the joys of reading and learning for all ages\. This program is geared for children of all ages and their parents\/caregivers! To prevent overcrowding, there are two storytimes at Calabazas on Wednesday morning\. The same storytime will be held twice,/g,
        "Children of all ages and their families can enjoy stories, songs, rhymes, fingerplays, and movement that build early literacy skills. To prevent overcrowding, Calabazas Library offers the same storytime twice on Wednesday morning,",
      ],
      [
        "at 10:30 and again at 11:15 a.m. Free, with limited capacity. Tickets available at the desk 30 minutes before the program starts. All individuals (of any age) attending need a ticket and must be present to receive their ticket.",
        `at 10:30 and again at 11:15 a.m. Free, with limited capacity. ${SJPL_DESK_TICKET_COPY}`,
      ],
      [
        /^Storytime is designed to accommodate a mix of ages and invites the entire family to participate in early literacy activities such as stories, songs, rhymes, fingerplays, and movement activities\. Storytime is a fun and interactive experience for the whole family that promotes the joys of reading and learning for all ages\. This program is geared for children of all ages and their parents\/caregivers!(?= After storytime, please stay and play with us!)/g,
        "Children of all ages and their families or caregivers can build early literacy skills through stories, songs, rhymes, fingerplays, and movement.",
      ],
      [
        /(Meet other families and have fun playing with new and old friends\. Free, with limited capacity\.) Tickets available at the desk 30 minutes before (?:the )?program starts\. All individuals \(of any age\) attending need a ticket and must be present to receive their ticket\./g,
        `$1 ${SJPL_DESK_TICKET_COPY}`,
      ],
      [
        "Join us for Music and Movement storytime. Music and Movement is designed to accommodate a mix of ages and invites the entire family to participate in early literacy activities through songs, rhymes, finger plays, and movement activities. " +
          "It is a fun, interactive experience for the whole family that promotes the joy of learning for all ages.",
        "At Music and Movement storytime, families with children of different ages can build early literacy skills through songs, rhymes, fingerplays, and movement.",
      ],
      [
        /^Music and Movement is designed to accommodate a mix of ages and invites the entire family to participate in early literacy activities through songs, rhymes, finger plays, and movement activities\. Music and Movement is a fun and interactive experience for the whole family that promotes the joys of learning for all ages\. This program is geared for children of all ages and their parents\/caregivers!/g,
        "Children of all ages, along with their families or caregivers, can build early literacy skills through songs, rhymes, fingerplays, and movement.",
      ],
      [
        "We host Vietnamese Storytime and Craft every Friday. Free, no registration is required.",
        "We host Vietnamese Storytime and Craft every Friday. Free. No registration is required.",
      ],
      [
        "Bilingual Music and Movement in English and Vietnamese is designed to accommodate a mix of ages and invites the entire family to participate in early literacy activities through songs, rhymes, finger plays, and movement activities both in English and Vietnamese. " +
          "Music and Movement is a fun and interactive experience for the whole family that promotes the joys of learning for all ages. This program is geared for children of all ages and their parents/caregivers! " +
          "Following the Storytime, kids will learn to make a simple and creative craft to take home!",
        "Children of all ages and their families or caregivers can build early literacy skills through songs, rhymes, fingerplays, and movement in English and Vietnamese. " +
          "After storytime, kids will learn to make a simple craft to take home.",
      ],
      [
        "After storytime, kids will learn to make a simple craft to take home. We host Vietnamese Storytime and Craft every Friday. " +
          "Free. No registration is required. Please note that this will be an indoor program. This program is developed to align with the Early Education Quality Standards.",
        "After storytime, children learn to make a simple craft they can take home. This free indoor program requires no registration. " +
          "It was designed to align with the Early Education Quality Standards. The library also hosts Vietnamese Storytime and Craft every Friday.",
      ],
      [
        /^Participating in the Reading to Children program is a great way for children to develop their imagination and spark a love for books, reading and learning\. Throughout this (\d+)-minute session, our trained volunteer or a staff member of the library will not only read to your kids but also engage with them using music, felts and finger plays\. As a result of participating in Reading to Children, your child will develop (?:their )?imagination and (?:a )?love of books and reading\./g,
        "In this $1-minute session, a trained volunteer or library staff member reads to children and leads activities with music, felt pieces, and fingerplays to help them develop their imaginations and a love of books, reading, and learning.",
      ],
      [
        "Children will enjoy a small group interaction with our volunteer. Pre-registration is not required,",
        "A volunteer reads to children in a small group. Pre-registration is not required,",
      ],
      ["in the Reading to Children corner, within the Children's Area.", "in the Reading to Children corner of the Children's Area."],
      [
        new RegExp(
          "((?:interaction with our volunteer(?:, Janani)?\\. They are also welcome to practice reading to our volunteer\\.|A volunteer reads to children in a small group\\.) " +
            "Pre-registration is not required, and children may drop in to hear a story any time during the program\\..+? Free\\.) No registration required\\.$",
          "g",
        ),
        "$1",
      ],
      [
        "Bring your favorite read and/or pick a new book from our collection of middle and high school level books, then get bedazzling. " +
          "Books and bedazzling supplies provided. Limit one book to take home and one book to bedazzle per teen.",
        "Bring a favorite book, choose one from the library's collection of books for middle and high school students, or do both. " +
          "The library provides books and bedazzling supplies. Each teen may take home one book and bedazzle one book.",
      ],
      SJPL_BEDAZZLING_EDIT,
      [
        "This program is for current Middle (6th-8th) and High School (9th-12th) grade students only. This birthday-themed program is in recognition of TeenHQ's 10th Anniversary!",
        "Students must currently be in middle school (6th–8th grade) or high school (9th–12th grade). This birthday-themed program celebrates TeenHQ's 10th anniversary.",
      ],
      [/(\S) TeenHQ Turns 10 Logo[.!]?$/g, "$1"],
      [
        /December 2026: Agnes Aubert's Mystical Cat Shelter by Heather Fawcett January 2027: Strangers: A Memoir of Marriage by Belle Burden February 2027: Villa Coco by Andrew Sean Greer\.?$/g,
        "The December 2026 selection is Agnes Aubert's Mystical Cat Shelter by Heather Fawcett. " +
          "In January 2027, the club will read Strangers: A Memoir of Marriage by Belle Burden. " +
          "The February 2027 selection is Villa Coco by Andrew Sean Greer.",
      ],
      [
        "December 5 - Secret Messages; December 12 - micro: bit 101; December 19 - Gingerbread Architecture; December 26 & January 2 - Canceled for Winter Break.",
        "The December 5 project is Secret Messages. On December 12, try micro:bit 101. The December 19 project is Gingerbread Architecture. " +
          "The December 26 and January 2 sessions are canceled for winter break.",
      ],
      [
        "Recommended for ages 4 and up with adult help, and 8 and up solo. Tickets available at the desk 30 minutes before the program starts. " +
          "All individuals attending need a ticket and must be present to receive their ticket.",
        "Recommended for ages 4 and up with adult help and ages 8 and up on their own. " + SJPL_DESK_TICKET_COPY,
      ],
      [
        "This program is designed for children with disabilities who use, or would benefit from, means of communication other than their voice. " +
          "They use AAC devices, iPads, pictures, pointing, or exchanging pictures to communicate. " +
          "It is designed for emergent communicators five years old and up (emergent communicators are new/existing AAC users who typically communicate with single words). " +
          "Open to children of all abilities!",
        "This storytime is designed for children with disabilities who use or would benefit from ways to communicate beyond speech. " +
          "Children may communicate using AAC devices, iPads, or pictures, or by pointing or exchanging pictures. " +
          "It's designed for emergent communicators ages five and up. Emergent communicators are new or existing AAC users who typically communicate with single words. " +
          "Children of all abilities are welcome.",
      ],
      SJPL_STORYTIME_CAREGIVER_EDIT,
      [
        "Join us to practice, build, and strengthen your English-speaking skills. This is a fun, welcoming and respectful environment for adult English learners. " +
          "Club meetings are held weekly and led online by a trained facilitator. Our dedicated and experienced volunteer, Patricia, leads the program and will help you build confidence in your English-speaking abilities. " +
          "Please be sure to register by clicking the Register button. By providing your email address, you will receive the Zoom meeting link before the program begins.",
        "Adults can practice speaking English and build confidence in a welcoming, respectful setting. Patricia, a trained and experienced volunteer, leads meetings online each week. " +
          "Use the Register button and provide your email address to receive the Zoom link before the program begins.",
      ],
      [
        "Messy Play presents Winter Slime! The Mt. Pleasant Neighborhood Library is bringing Messy Play to the library. " +
          "Winter Slime is a fun activity for learning how to make slime. Participants get to choose which color Winter Slime they want to make, mix all the ingredients, and take their slime concoction home! Recommended for ages 3-10.",
        "Make winter slime with Messy Play at the Mt. Pleasant Neighborhood Library. Choose a color, mix the ingredients, and take your slime home. Recommended for ages 3 to 10.",
      ],
      ["For the best experience we recommend bringing your own mobile device", "For the best experience, we recommend bringing your own mobile device"],
      ["an overview of SJPL's e-books collections from the library website with a focus on Libby/Overdrive", "an overview of SJPL's e-book collections on the library website, with a focus on Libby from OverDrive"],
      ["If time allows, another app - Hoopla will be covered.", "If time allows, the session will also cover Hoopla."],
      ["Use of controls like muting and un-muting audio or video, how to see and use the chat function.", "Learn to mute and unmute audio or video and use the chat."],
      ["Create groups (family, emergency). Backup and sync safely.", "Create groups (family, emergency). Back up and sync safely."],
      ["How to activate and use voice assistants Siri or Google Assistant.", "Learn to activate and use Siri or Google Assistant."],
      [
        "November 28th - Using Siri or Google Assistant - Learn to activate and use Siri or Google Assistant. Practice common commands (weather, timers, calls). Manage privacy settings and shortcuts.",
        SJPL_EASY_TECH_VOICE_ASSISTANT_COPY,
      ],
      ["(no program in December). Free. Class limited to ", "There is no program in December. The class is free and limited to "],
      ["Registration Recommended. Walk-Ins welcome if space is available.", "Registration is recommended. Walk-ins are welcome if space is available."],
      ["and write basic sentences Lớp này sẽ", "and write basic sentences. Lớp này sẽ"],
      ["This is an Open Rehearsal featuring the Chinese Erhu (the Erhu is a traditional", "This is an open rehearsal featuring the Chinese erhu (the erhu is a traditional"],
      ["vocabulary as needed. Program is drop in and free. No registration needed.", "vocabulary as needed. The program is free and offered on a drop-in basis. No registration needed."],
      ["and write basic sentences Free. Registration requested,", "and write basic sentences. Free. Registration requested,"],
      [
        /You will: • Learn basic vocabulary • Understand simple grammar • Read simple texts and write basic sentences(?:\.|(?= Free\.))/g,
        "Practice using basic vocabulary and grammar, reading simple texts, and writing basic sentences.",
      ],
      [
        "Grab your projects or supplies to start a new one and join us Tuesdays in the Vineland Library Community Room. All hand needle crafts welcome!",
        "Bring a project or supplies to start a new one and join us on Tuesdays in the Vineland Library Community Room. All hand needlecrafts are welcome!",
      ],
      [
        "Bilingual Hindi-English Storytime The Almaden Branch library warmly invites you to a bilingual Hindi-English Storytime for the community.",
        "The Almaden Branch Library invites you to a bilingual Hindi-English storytime for the community.",
      ],
      ["This special Storytime helps children", "This special storytime helps children"],
      ["traditional rhymes and stories from the Indian culture.", "traditional rhymes and stories from Indian culture."],
      ["this engaging program is aimed for kids", "this program is intended for children"],
      ["द्विभाषी हिंदी-अंग्रेज़ी कहानी समय अल्माडेन ब्रांच पुस्तकालय", "अल्माडेन ब्रांच पुस्तकालय"],
      [
        /^ESL Listening & Speaking 1 (?:- )?This is a non-credit, high-beginning-level ESL course\./g,
        "ESL Listening & Speaking 1 is a noncredit course for high-beginning English learners.",
      ],
      [
        /^Learn to pronounce basic words accurately, communicate effectively, understand and use basic grammar structures, and build their foundational vocabulary\. This is a non-credit, high-beginning-level ESL course\./g,
        "This noncredit ESL course is for learners at the high-beginning level. Learn to pronounce basic words accurately, communicate effectively, understand and use basic grammar, and build your foundational vocabulary.",
      ],
      [
        "To Enroll, You Must: Complete and pass the Self-Guided Computer Assessment.",
        "To enroll, complete and pass the Self-Guided Computer Assessment.",
      ],
      [
        "To ensure accurate results, the GSP should be completed independently and in a quiet setting, without assistance from others.",
        "For accurate results, complete the assessment on your own in a quiet setting.",
      ],
      [
        /\bESL 502 Course Information: Starts: ([^;]+, \d{4}); Ends: ([^;]+, \d{4}); Class Days: ([^;]+); Time: (\d{1,2}:\d{2} [AP]M) [–-] (\d{1,2}:\d{2} [AP]M); Instructor: TBD\./g,
        "ESL 502 runs from $1, through $2. Classes meet $3 from $4 to $5. The instructor is to be determined.",
      ],
      [
        "ESL Escucha y Conversación 1 (Curso de ESL sin crédito, nivel básico alto) Los estudiantes",
        "ESL Escucha y Conversación 1 (curso de ESL sin crédito, nivel básico alto). Los estudiantes",
      ],
      [
        "Para inscribirte, debes: Completar y aprobar la evaluación de computadora autoguiada (No es un examen—es simplemente una evaluación para ayudarnos a colocarte en la clase de ESL más adecuada según tu nivel actual de inglés. Para obtener resultados precisos, debes completar la evaluación de forma individual y en un lugar tranquilo, sin la ayuda de otras personas). Completar el formulario de inscripción.",
        "Para inscribirte, completa y aprueba la evaluación autoguiada en computadora. No es un examen. La evaluación nos ayuda a asignarte a la clase de ESL más adecuada para tu nivel de inglés. Para obtener resultados precisos, hazla sin ayuda y en un lugar tranquilo. Completa el formulario de inscripción.",
      ],
      [
        /Programar una cita para realizar la evaluación, enviando un email a:? ([\w.+-]+@[\w.-]+\.[a-zA-Z]{2,})\.? (?=Información del Curso ESL 502:|El curso ESL 502\b)/g,
        "Envía un correo electrónico a $1 para programar una cita para la evaluación. ",
      ],
      [
        /Información del Curso ESL 502: Inicio: (\d{1,2} de \p{L}+ de \d{4}); Finaliza: (\d{1,2} de \p{L}+ de \d{4}); Días de Clase: ([\p{L}, ]+); Hora: (\d{1,2}:\d{2} [ap]\.m\.) [–-] (\d{1,2}:\d{2} [ap]\.m\.);? Instructor: TBD\./gu,
        (_match, startDate, endDate, days, startTime, endTime) =>
          `El curso ESL 502 comienza el ${startDate.toLowerCase()} y termina el ${endDate.toLowerCase()}. Las clases son los ${days.toLowerCase()} de ${startTime} a ${endTime} El instructor está por definir.`,
      ],
      ["After, we'll take what we've learned to create art of our own!", "Then we'll use what we've learned to make art of our own."],
      // The full Almaden rewrite matches the list after these phrase edits.
      [
        "Using the library's pay-to-print system; Walking you through a Digital Skills Building Pathways lesson; And much more!",
        "Using the library's pay-to-print system and working through a Digital Skills Building Pathways lesson, among other topics.",
      ],
      ["Using Discover & Go to reserve free or reduced tickets", "Using Discover & Go to reserve free or reduced-price tickets"],
      ...SJPL_TECH_APPOINTMENT_EDITS,
      [
        SJPL_ALMADEN_TECH_INTRO + " an appointment for assistance with: " +
          SJPL_ALMADEN_TECH_LIST_VARIANT + " Appointments are required.",
        "The Almaden Branch offers one-on-one tech help by appointment. " + SJPL_ALMADEN_TECH_COPY,
      ],
      [
        SJPL_ALMADEN_TECH_INTRO + " an appointment for assistance with: " +
          SJPL_ALMADEN_TECH_LIST_VARIANT.replace("Accessing and searching Consumer Reports; ", "") + " Appointments are required.",
        "The Almaden Branch offers one-on-one tech help by appointment. " + SJPL_ALMADEN_SHORT_LIST_COPY,
      ],
      [
        SJPL_ALMADEN_SHORT_LIST_COPY,
        "Learn to read ebooks and listen to audiobooks with Libby from OverDrive. You can also find ebooks from Enki or " +
          "read the New York Times or the San Jose Mercury News online. Get help connecting to Wi-Fi or a hotspot, navigating " +
          "the SJPL website, or using the library's pay-to-print system. Explore language lessons with Mango. Ask how to check " +
          "out a 7-day pass to Great Courses through Libby or reserve free or reduced-price tickets to local museums and " +
          "attractions with Discover & Go. You can also work through a Digital Skills Building Pathways lesson.",
      ],
      [
        SJPL_ALMADEN_TECH_INTRO + " a 30-minute appointment for assistance with: Learning to use Libby (formerly OverDrive) to read ebooks and listen to e-audiobooks; " +
          "Accessing non-OverDrive e-books and audiobooks from Boundless, Cloud Library, and Enki; Using Hoopla to read, listen and watch; " +
          "Accessing the New York Times and/or the San Jose Mercury News online; Accessing and searching Consumer Reports; Learning a new language with Mango; " +
          "Connecting to Wi-Fi/hotspots; Using Discover & Go to reserve free or reduced-price tickets to local museums and attractions; " +
          "Navigating the SJPL website; Checking out a 7-day pass to access Great Courses from Libby or Hoopla; " +
          "Using the library's pay-to-print system and working through a Digital Skills Building Pathways lesson, among other topics. Appointments are required.",
        "The Almaden Branch offers 30-minute tech help appointments. Get help reading ebooks and listening to audiobooks through Libby (formerly OverDrive) or through Boundless, Cloud Library, and Enki. " +
          "You can also learn to read, listen, and watch with Hoopla. The library can help you read the New York Times and the San Jose Mercury News online or search Consumer Reports. " +
          "Get help learning a language with Mango, connecting to Wi-Fi or a hotspot, or reserving free or reduced-price tickets to local museums and attractions through Discover & Go. " +
          "Other topics include navigating the SJPL website, checking out a 7-day pass to Great Courses through Libby or Hoopla, using the library's pay-to-print system, " +
          "and working through a Digital Skills Building Pathways lesson.",
      ],
      [
        /^(The Almaden Branch offers one-on-one tech help by appointment\.(?: .*?\.)?) (?:Appointments are required|By appointment only)\.(?= |$)/g,
        "$1",
      ],
      [
        "Bring your imagination to life with digital art. We will explore creative tools and techniques using the popular Sketchbook app. " +
          "We will learn to use Sketchbook, a beginner drawing app for the iPad. This is a fun class for students to bring their imagination " +
          "and ideas to life, all while learning to use good design principles. All materials needed will be provided.",
        "Learn to draw on an iPad with Sketchbook, a drawing app for beginners. Explore digital drawing tools, techniques, and basic design " +
          "principles as you turn your ideas into drawings. All materials are provided.",
      ],
      ["High School and Middle School students are welcome Free program.", "Middle and high school students are welcome. The program is free."],
      [
        "Stop by and paint a holiday book box. We'll supply you with a blank book storage box that you can paint to resemble a popular holiday novel or make a creation of your own. These boxes make excellent gifts for friends or decorations, jewelry boxes, and holders of odds and ends for yourself!",
        "We'll provide a blank book box. Paint it to look like a popular holiday novel or create your own design. Give it to a friend, display it, or use it to store jewelry and other small items.",
      ],
      [
        "Middle and high school students are welcome. The program is free. No registration.",
        "Middle and high school students are welcome. The program is free. No registration is required.",
      ],
      [
        "For learners with limited ability in English, students will practice speaking using guided dialogues to help them navigate in the community they live in.",
        "Learners with limited English can practice speaking through guided dialogues for everyday situations in their community.",
      ],
      ["In this drop-in program participants will be able to choose from prepared designs", "In this drop-in program, participants can choose from prepared designs"],
      ["Creación de botones para Winter Reading ¡Ven a", "Creación de botones para Winter Reading. ¡Ven a"],
      ["If you do you win a prize! * This program", "If you do, you'll win a prize! This program"],
      ["*Premios disponibles hasta agotar existencias.", "Los premios están disponibles hasta agotar existencias."],
      ["Búsqueda del Tesoro de Winter Reading ¿Puedes", "Búsqueda del tesoro de Winter Reading. ¿Puedes"],
      [
        "Prize available while supplies last. Búsqueda del tesoro de Winter Reading.",
        "Prizes are available while supplies last. Búsqueda del tesoro de Winter Reading.",
      ],
      [
        /¿Puedes ayudarnos a encontrarlos todos\? ¡Si lo logras, ganarás un premio! (¡Justo a tiempo para las fiestas, [^?]+\?) ¿Nos ayudas a encontrarlos\? ¡Si los encuentras, ganarás un premio!/g,
        "$1 ¿Nos ayudas a encontrarlos todos? ¡Si los encuentras, ganarás un premio!",
      ],
      [/\bDecember 0([1-9])(?= - (?:Rock Penguins|Glowing Lanterns)\b)/g, "December $1"],
      ["Adults, teens and children welcome.", "Adults, teens, and children are welcome."],
      ["• October – Cardboard Nicho. Recommended items to bring:", "For October's cardboard nicho, consider bringing"],
      ["• November – Embossing Aluminum Food Charms. Recommended items to bring:", "For November's embossed aluminum food charms, consider bringing"],
      ["• December – Felt and Beaded Patches. Recommended items to bring:", "For December's felt and beaded patches, consider bringing"],
      [
        "• Agosto – Paisaje de playa en collage • Septiembre – Pintura de hongos",
        "En agosto, el proyecto es un collage de un paisaje de playa. En septiembre, el proyecto es una pintura de hongos.",
      ],
      ["• Octubre – Nicho de cartón. Materiales recomendados para traer:", "Para el nicho de cartón de octubre, se recomienda traer"],
      ["• Noviembre – Dijes de aluminio con relieve. Artículos recomendados para traer:", "Para los dijes de aluminio con relieve de noviembre, se recomienda traer"],
      ["• Diciembre – Parches de fieltro y cuentas. Artículos recomendados para traer:", "Para los parches de fieltro y cuentas de diciembre, se recomienda traer"],
      ["grammar, and dialogue. Program is drop in and free. No registration needed.", "grammar, and dialogue. The program is free and offered on a drop-in basis. No registration needed."],
      ["Free. Offered in-person, in English or", "Free. Offered in person, in English or"],
      ["Community Service webpage or more information", "Community Service webpage for more information"],
      ["Sessions take place every 1st and 3rd (& 5th, if applicable) Tuesdays.", "Sessions take place on the 1st and 3rd (& 5th, if applicable) Tuesdays."],
      ["Topics may include creating simple sentence structures, some basic grammar, and build up to writing a simple paragraph.", "Topics may include creating simple sentence structures, learning some basic grammar, and building up to writing a simple paragraph."],
      ["want to learn more/complex English", "want to learn more complex English"],
      [
        [
          "Vineland's English Learning series: ELL Beginning English: A beginner program for learners with limited English skills; approximately levels 0-2;",
          "ELL Grammar and Vocabulary Club: An intermediate program for learners that know some English but want to learn more complex English; approximately levels 2-3;",
          "ELL Conversation Club: An advanced program for learners to practice speaking and listening while also learning about American culture and idioms; approximately levels 3-4;",
          "ELL Writing Club: A program where English learners at levels from high beginner to advanced can learn and practice their English writing skills; approximately levels 2-4.",
        ].join(" "),
        [
          "Vineland's English Learning series includes the following programs.",
          "ELL Beginning English is for learners with limited English skills (approximately levels 0–2).",
          "ELL Grammar and Vocabulary Club is for intermediate learners who know some English and want to develop more advanced skills (approximately levels 2–3).",
          "ELL Conversation Club is for advanced learners who want to practice speaking and listening and learn about American culture and idioms (approximately levels 3–4).",
          "ELL Writing Club is for learners from high beginner through advanced who want to practice writing (approximately levels 2–4).",
        ].join(" "),
      ],
      [
        "Participants will have the opportunity to learn & develop their speaking, listening, reading and writing skills.",
        "Participants can build their speaking, listening, reading, and writing skills.",
      ],
      [
        "Participants will have the opportunity to practice & develop their speaking and listening skills as well as learn about American culture and common phrases/idioms.",
        "Participants can build their speaking and listening skills and learn about American culture, common phrases, and idioms.",
      ],
      [
        "Vineland's English Learning series: ELL Beginning English: The Basics - A beginner program for learners with limited English skills",
        "Vineland's English Learning series includes these programs. ELL Beginning English: The Basics is for beginners with limited English skills",
      ],
      [
        "; ELL Intermediate English: Grammar and Vocabulary Club - An intermediate program for learners that know some English but want to learn more complex English",
        ". ELL Intermediate English: Grammar and Vocabulary Club is for intermediate learners who know some English and want to develop more advanced skills",
      ],
      [
        "; ELL Advanced English: Conversation Club - An advanced program for learners to practice speaking and listening while also learning about American culture and idioms",
        ". ELL Advanced English: Conversation Club is for advanced learners who want to practice speaking and listening and learn about American culture and idioms",
      ],
      [
        "; ELL Writing Club: A program where English learners at levels from high beginner to advanced can learn and practice their English writing skills",
        ". ELL Writing Club helps learners from high beginner through advanced develop and practice their English writing skills",
      ],
      [
        "; ELL Reading & Speaking: A program where English learners at levels from high beginner to advanced can read aloud and practice their pronunciation",
        ". ELL Reading & Speaking gives learners from high beginner through advanced a chance to read aloud and practice pronunciation",
      ],
      [/; approximately levels (\d+)-(\d+)(?=[.;])/g, " (approximately levels $1–$2)"],
      [
        "You'll learn: how to start the game; what the tiles mean; the rules of the game and how to win; and how to create sets and play.",
        "You'll learn how to start the game, what the tiles mean, and how to create sets. You'll also learn the rules, including how to play and win.",
      ],
      [
        "Free. Placement test and registration required. Learn basic reading, writing, speaking, & listening skills with your library for free! " +
          "This class meets in person at the Seven Trees Branch Library and is led by a certified English instructor in collaboration with Overfelt Adult Education Center at no cost.",
        "The class is free. A placement test and registration are required. Learn basic reading, writing, speaking, and listening skills. " +
          "A certified English instructor leads the class in person at Seven Trees Branch Library in collaboration with Overfelt Adult Education Center.",
      ],
      ["Young writers, 2nd Grade to 5th Grade (ages 7-11) are invited", "Young writers in 2nd through 5th grade (ages 7-11) are invited"],
      [/generously sponsored by the Pearl Avenue Friends of the Library$/g, "generously sponsored by the Pearl Avenue Friends of the Library."],
      [/send an email to ab\.sjpl@sjlibrary\.org$/g, "send an email to ab.sjpl@sjlibrary.org."],
      ["Students in Kindergarten through 5th grade", "Students in kindergarten through 5th grade"],
      [/Gratis\. Bilingüe$/g, "Gratis. Bilingüe."],
      [/Para mayor información escribe a marcela\.guevara@sjlibrary\.org$/g, "Para mayor información, escribe a marcela.guevara@sjlibrary.org."],
      ["to Grab a Pumpkin Craft. All materials", "to grab a pumpkin craft. All materials"],
      ["For Children 0-10 while supplies last.", "For children 0-10 while supplies last."],
      ["This session is idea for beginners seeking", "This session is ideal for beginners seeking"],
      ["a free design from Thingiverse or similar site.", "a free design from Thingiverse or a similar site."],
      ["Tiempo de Cuentos & Stay and Play Tiempo de Cuentos está", "Tiempo de Cuentos & Stay and Play: Tiempo de Cuentos está"],
      ["11:30 a.m. - 12:00 pm; Stay & Play:", "11:30 a.m. - 12:00 p.m.; Stay & Play:"],
      [/\bLapsit Storytime (?=\d{1,2} to \d{1,2}:\d{2} a\.m\.)/g, "Lapsit Storytime: "],
      [/\bIcan\b/g, "ICAN"],
      [/\b(sjpl\.org\/storytimes) (?=Giờ kể chuyện)/g, "$1. "],
      [
        "Vietnamese Storytime with ICAN welcomes children and their caregivers to participate in early literacy activities in both Vietnamese and English. " +
          "This program is geared for children of all ages and their parents/caregivers!",
        "Children of all ages and their parents or caregivers can take part in early literacy activities in Vietnamese and English at this storytime with ICAN.",
      ],
      [
        "Chương trình này dành cho trẻ em ở mọi lứa tuổi và phụ huynh/người chăm sóc!",
        "Chương trình này dành cho trẻ em ở mọi lứa tuổi và phụ huynh hoặc người chăm sóc.",
      ],
      ["Caregivers are welcomed to join.", "Caregivers are welcome to join."],
      [
        "Join us for socializing, finding new friends, networking, crafting, and much more! " +
          "Adaptive Activities are geared towards teens and adults with developmental and intellectual disabilities. " +
          "Caregivers are welcome to join. This month we'll be playing bingo. Free.",
        "Play bingo for free this month. The Adaptive Activities program brings teens and adults with developmental and intellectual disabilities together " +
          "for crafting, networking, and a chance to make friends. Caregivers are welcome.",
      ],
      ["takes the forms of seminars, workshops and roundtable discussions.", "takes the form of seminars, workshops and roundtable discussions."],
      ["English in-person at the Biblioteca Latinoamericana!", "English in person at the Biblioteca Latinoamericana!"],
      [
        "¡Ven a practicar hablar y escuchar inglés en persona en la Biblioteca Latinoamericana!",
        "¡Ven a la Biblioteca Latinoamericana a practicar conversación y comprensión oral en inglés!",
      ],
      [
        "Come practice speaking and listening in English in person at the Biblioteca Latinoamericana!",
        "Come to the Biblioteca Latinoamericana to practice speaking and listening in English!",
      ],
      ["with other intermediate level adult learners", "with other intermediate-level adult learners"],
      ["This program is in-person at Santa Teresa Branch Library.", "This program is held in person at Santa Teresa Branch Library."],
      ["Paper Rockets Learn what makes", "Paper Rockets. Learn what makes"],
      ["Origami for the First Time Origami for Fun! Folding for Fun Origami Zoo", '"Origami for the First Time"; "Origami for Fun!"; "Folding for Fun"; "Origami Zoo".'],
      ['"Origami Zoo".', '"Origami Zoo."'],
      [
        "The library suggests reading Origami for the First Time, Origami for Fun!, Folding for Fun, and Origami Zoo.",
        'The library suggests reading "Origami for the First Time" and "Origami for Fun!" It also recommends "Folding for Fun" and "Origami Zoo."',
      ],
      ["(Recommended ages 5 years and up due to small parts).", "(Recommended for ages 5 years and up due to small parts.)"],
      ["their own Graham Cracker Haunted House for Halloween!", "their own graham cracker haunted house for Halloween!"],
      ["is for Middle and High Schoolers (grades 6-12) only.", "is for middle and high schoolers (grades 6-12) only."],
      ["focuses on building creativity, social-emotional, and school readiness skills", "focuses on building creativity, social-emotional skills, and school readiness skills"],
      ["The flow of the game; Make sets during the game; How to win it.", "The flow of the game; How to make sets during the game; How to win it."],
      ["the flow of the game; making sets during the game; how to win.", "the flow of the game; how to make sets during the game; how to win."],
      [/No registration required, Materials Will Be Provided$/g, "No registration required. Materials will be provided."],
      [/Free\. No registration required$/g, "Free. No registration required."],
      [/Free, No registration required$/g, "Free. No registration required."],
      [
        "digital design files. You can also watch these tutorial videos ahead of time to get a better idea of how to use the Cricut machine and Design Space.",
        "digital design files. You can also watch tutorials on using the Cricut machine and Design Space before the workshop.",
      ],
      [
        "Recommended for: Children in grades K–3 and their caregivers. Please note: Caregivers must remain in the Children's Area during the program.",
        "Recommended for children in grades K–3 and their caregivers. Caregivers must remain in the Children's Area during the program.",
      ],
      [
        "Join us every 1st Wednesday of the month for Music & Movement! Music & Movement is designed to accommodate a mix of ages and " +
          "invites the entire family to participate in early literacy activities through songs, rhymes, finger plays, and movement activities. " +
          "Music & Movement is a fun and interactive experience for the whole family that promotes the joys of learning for all ages. " +
          "This program is geared for children of all ages and their parents/caregivers.",
        "Join us on the first Wednesday of each month for Music & Movement. Children of all ages and their parents or caregivers " +
          "can build early literacy skills together through songs, rhymes, fingerplays, and movement.",
      ],
      // Fix the source spelling before matching the longer King Library passage.
      ["Music and Movement is a high energy Storytime", "Music and Movement is a high-energy storytime"],
      [
        "Music and Movement at the King Library Children's Room. Music and Movement is designed to accommodate a mix of ages; " +
          "we invite the entire family to participate in early literacy activities and develop motor skills through song and movement activities - " +
          "sometimes with scarves, shaky eggs, and rhythm sticks! Music and Movement is a high-energy storytime - a fun and interactive experience " +
          "for the whole family that promotes the joys of learning and movement. We'll start with a story, then move and groove to our monthly playlist.",
        "Music and Movement in the King Library Children's Room. Families with children of different ages can build early literacy and motor skills " +
          "with songs and movement, sometimes using scarves, shaky eggs, and rhythm sticks. This high-energy storytime starts with a story, " +
          "followed by movement to a monthly playlist.",
      ],
      [
        /(Junior STEAM \(Thursdays\) or Family STEAM \(Saturdays\) may be a better fit\.) Tickets available at the desk 30 minutes before the program starts\. All individuals \(of any age\) attending need a ticket and must be present to receive their ticket\./g,
        `$1 ${SJPL_DESK_TICKET_COPY}`,
      ],
      [
        "Join us for a class series covering: The naturalization process; U.S. history and government; English language skills for the citizenship interview.",
        "Join us for a class series on the naturalization process, U.S. history and government, and English skills for the citizenship interview.",
      ],
      // Hyphenate the library source before matching the longer Sphero passage.
      ["simple, beginner friendly activities", "simple, beginner-friendly activities"],
      [
        "Learn the basics of Sphero. Learn to roll, aim, control the LEDs, change heading, and detect collisions. Once you have the basics down, " +
          "you can practice coding through simple, beginner-friendly activities. Students will be introduced to coding and robotics using the iPad and Sphero robots.",
        "Learn the basics of coding and robotics with an iPad and Sphero robots. Practice rolling, aiming, controlling the LEDs, changing direction, " +
          "and detecting collisions. Then try simple, beginner-friendly coding activities.",
      ],
      ["between 3 p.m. and 4:30 pm.", "between 3 p.m. and 4:30 p.m."],
      [/Until (\d{1,2}(?::\d{2})? [APap][Mm]) the Storytime librarian/g, "Until $1, the Storytime librarian"],
      [
        /meets on the first \[or 2nd if (?:lands on closure|it falls on a closure)\] Wednesday of each month at (\d{1,2}:\d{2} [AP]M)\./g,
        "meets at $1 on the first Wednesday of each month, or on the second Wednesday if the library is closed on the first.",
      ],
      ["For more information go to www.sjpl.org/teensreach Registration not necessary, it is used as a headcount for room preparation.", "For more information, go to www.sjpl.org/teensreach. Registration is not necessary; it is used as a headcount for room preparation."],
      ["All teens welcome to the activities.", "All teens are welcome to participate."],
      [
        "Get free one-on-one support with everyday tech questions! Our Tech Mentor can help you with: basic smartphone, tablet, and computer help; " +
          "setting up and using email; downloading and using apps; making video calls (Zoom, FaceTime, Google Meet, etc.); " +
          "browsing the internet (search engine basics, making simple searches, etc.); navigating the SJPL website and digital resources.",
        "Get free one-on-one help with basic smartphone, tablet, and computer tasks. A tech mentor can help you set up and use email, " +
          "download and use apps, make video calls with tools like Zoom, FaceTime, and Google Meet, browse the internet, use search engines, " +
          "run simple searches, and use the SJPL website and digital resources.",
      ],
      [
        "Eliminate fines/fees related to lost or damaged items by being read to. Attend this program to have $5 deducted from juvenile accounts for every 15 minutes you are read to.",
        "You can use this program to reduce fines and fees for lost or damaged items. The library deducts $5 from juvenile accounts for every 15 minutes you are read to.",
      ],
      [
        "The library deducts $5 from juvenile accounts for every 15 minutes you are read to.",
        "The library applies a $5 credit to the child's account for every 15 minutes of reading.",
      ],
      [
        "Tell a story to a Furry Friend! Children are invited to practice reading to gentle, trained assistance dogs who love books! Practice reading skills while relaxing next to a cute Furry Friend.",
        "Children can practice reading aloud to gentle, trained assistance dogs.",
      ],
      ["To join Teens Reach you must", "To join Teens Reach, you must"],
      [
        "Teens are invited to join Bascom Library Teens Reach in person every 3rd Tuesday of the month!",
        "Teens can join Bascom Library's Teens Reach group in person on the 3rd Tuesday of each month.",
      ],
      [
        /For more information go to: (www\.sjpl\.org\/teensreach)\. For ages (\d+[-–]\d+)\. Held in (Group Study Room \d+)\./gi,
        "Visit $1 for details. The meeting is for ages $2 and takes place in $3.",
      ],
      [
        "Pick/Elect Leadership + Perler Beads",
        "Choose group leaders and work with Perler beads",
      ],
      [
        "Lanyards/Boondoggles",
        "Lanyards / boondoggles",
      ],
      [
        "Halloween Decorations Upcycling / Woodworking",
        "Upcycling Halloween decorations / woodworking",
      ],
      [
        "Autumn/Diwali/Thanksgiving Themed Painting on 5x7 Canvas [Acrylic Paints]",
        "Acrylic painting on 5x7 canvas with autumn, Diwali, and Thanksgiving themes",
      ],
      [
        "For more information go to www.sjpl.org/teensreach All teens are welcome to participate.",
        "For more information, go to www.sjpl.org/teensreach. All teens are welcome to participate.",
      ],
      ["Free, with limited capacity. Program finishes by ", "Admission is free. Space is limited. The program finishes by "],
      ["Join us in this monthly workshop to learn operate 3D printing and Cricut machine.", "Join us in this monthly workshop to learn to operate a 3D printer and a Cricut machine."],
      [
        /Course information: Every Wednesday,? (\d{1,2}:\d{2})-(\d{1,2}:\d{2} [AP]M),? (\d{1,2}\/\d{1,2}\/\d{2,4})-(\d{1,2}\/\d{1,2}\/\d{2,4})\.? Each week\b,?/g,
        "The series meets Wednesdays, $1 to $2, from $3 through $4. Each week,",
      ],
      ["application process and practice new skills No class ", "application process and practice new skills. No class "],
      [/No class (\d{1,2}\/\d{1,2}\/\d{2,4})$/g, "No class $1."],
      ["Students in Kindergarten through 6th grade", "Students in kindergarten through 6th grade"],
      ["Join us at Evergreen library for LEGO fun.", "Join us at Evergreen Library for LEGO fun."],
      ["your child will develop imagination and love of books and reading.", "your child will develop their imagination and a love of books and reading."],
      ["1st Wednesday: Cars 2nd Wednesday: Superhero Obstacle Course (ages 3-8) 3rd Wednesday: LEGO Duplo Blocks 4th Wednesday: Cars 5th Wednesday: LEGO Duplo Blocks Recommended", "1st Wednesday: Cars; 2nd Wednesday: Superhero Obstacle Course (ages 3-8); 3rd Wednesday: LEGO Duplo Blocks; 4th Wednesday: Cars; 5th Wednesday: LEGO Duplo Blocks. Recommended"],
      ["*Additional titles to be selected in November Free.", "Additional titles to be selected in November. Free."],
      ["Have your resume reviewed by a SJPL Works", "Have your resume reviewed by an SJPL Works"],
      ["Parking validation for garage at", "Parking validation for the garage at"],
      [
        "Parking validation for the garage at 88 S. 4th Street will be provided at the program.",
        "The program offers parking validation for the garage at 88 S. 4th Street.",
      ],
      ["E Newsletter Signup Get the inside", "E-newsletter Signup: Get the inside"],
      ["E-newsletter signup Get the inside", "E-newsletter Signup: Get the inside"],
      ["pause and reflect about how", "pause and reflect on how"],
      ["This programs is immediately", "This program is immediately"],
      // The companion STAR-method workshop ends at 12:45 PM, when this session
      // begins (SJPL's November 4 listings, reviewed 2026-10-31).
      ["This program is immediately proceeded by:", "This program is immediately preceded by"],
      // The source's "programs"/"proceeded" typos must be repaired first;
      // a refreshed source has not passed through the published-copy repairs.
      ['This program is immediately preceded by Interviewing with confidence: Managing your emotions in the interview process In partnership with SJSU Department of Communication Studies Free.', 'This program is immediately preceded by "Interviewing with confidence: Managing your emotions in the interview process." In partnership with the SJSU Department of Communication Studies. Free.'],
      ["STAR method In partnership with SJSU Department of Communication Studies Free.", "STAR method. In partnership with the SJSU Department of Communication Studies. Free."],
      ["Other accommodations can be made available with request.", "Other accommodations can be made available upon request."],
      ["3D print quality and time needed to complete prints is not guaranteed.", "3D print quality and the time needed to complete prints are not guaranteed."],
      ["printed as a. Png.", "printed as a PNG file."],
      [
        /Poster Printing: All prints must be assembled on a ([^.\r\n]+) canvas and printed as a PNG file\./g,
        "Poster Printing: Set up your design on a $1 canvas and save it as a PNG file.",
      ],
      ["There are scrap material and thread available but", "Scrap material and thread are available, but"],
      ["An iron and ironing board is also available.", "An iron and ironing board are also available."],
      ["If your bring your own printout", "If you bring your own printout"],
      ["All measurements below are diameter length in inches.", "All measurements below are diameters in inches."],
      ["Suitable for Intermediate English learners.", "Suitable for intermediate English learners."],
      ["Each session is conducted in-person by", "Each session is conducted in person by"],
      ["Our in-person meet up plans:", "Our in-person meetup plans:"],
      ["(5:00 p.m. to 6:00 p.m.) No experience", "(5:00 p.m. to 6:00 p.m.); No experience"],
      ["Participants Must be at least 15-years-old as participation", "Participants must be at least 15 years old, as participation"],
      ["This is an interactive structured program", "This is an interactive, structured program"],
      ["Perfectly tailored for learners from all backgrounds whether", "It is perfectly tailored for learners from all backgrounds, whether"],
      ["the four core language skills - Speaking, Listening, Reading and Writing aligned with", "the four core language skills—speaking, listening, reading, and writing—in alignment with"],
      [
        "Children will learn through physical workbooks, worksheets and short audio/visual tools provided for the program, ensuring a rich and engaging experience.",
        "Children will use printed workbooks, worksheets, and short audio and visual materials provided by the program.",
      ],
      ["As an added challenge participants", "As an added challenge, participants"],
      ["a balloon popping battle", "a balloon-popping battle"],
      [/held on the (1st|2nd|3rd|4th|5th) (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) at (\d{1,2}(?::\d{2})? [AP]M) of the month in /g, "held on the $1 $2 of the month at $3 in "],
      ["in Pearl Ave Branch Library Community Room.", "in the Pearl Ave Branch Library Community Room."],
      ["Learn the fun of collecting stamps", "Discover the fun of collecting stamps"],
      ["or topic exciting to you.", "or a topic that excites you."],
      ["Meetings typically have a presentation targeted to less experienced collectors from an experienced collector.", "Meetings typically feature a presentation by an experienced collector for less experienced collectors."],
      ["Today we have free play with Paint!", "Today we have free play with paint!"],
      ["This month's we'll learn", "This month we'll learn"],
      ["This program is in Celebration of Diwali.", "This program is in celebration of Diwali."],
      ["ALL supplies are provided!", "All supplies are provided!"],
      ['The current series: "Meet the Instruments & Meet the Dynasties" will', 'The current series, "Meet the Instruments & Meet the Dynasties", will'],
      ["March 5,2027", "March 5, 2027"],
      ["a versatile Mezzo Soprano who has studied Opera, Theater, Music and Dance, and has toured internationally, with", "a versatile mezzo-soprano who has studied opera, theater, music and dance, and has toured internationally with"],
      ["concert halls such as:", "concert halls such as"],
      ["lesser-known Art Songs of great Classical composers.", "lesser-known art songs of great classical composers."],
      ["Master of Music Degree", "Master of Music degree"],
      ["a Bachelors Degree", "a bachelor's degree"],
      ["in Master classes", "in master classes"],
      ["film soundtracks She", "film soundtracks. She"],
      ["the World Premier of his one act opera", "the world premiere of his one-act opera"],
      ["Ages: 7-11 (2nd grade to 5th grade) Registration Recommended", "Ages: 7-11 (2nd grade to 5th grade). Registration recommended."],
      ["This program is presented by: Furry Friends Pet Assisted Therapy Services Please", "This program is presented by Furry Friends Pet Assisted Therapy Services. Please"],
      ["your own personal dogs, or pets.", "your own dogs or other pets."],
      ["Este programa es presentado por: Furry Friends Pet Assisted Therapy Services Por favor", "Este programa es presentado por Furry Friends Pet Assisted Therapy Services. Por favor"],
      ["sus propios perros, ni mascotas.", "sus propios perros ni mascotas."],
      ["There are record lows in savings, record high in spending, and stepping into adulthood without the foundational education in Personal Finance.", "There are record lows in savings and record highs in spending, and young adults are stepping into adulthood without foundational education in personal finance."],
      ["every Sat. Morning at", "every Sat. morning at"],
      ["4:00 p.m. -5:00 p.m. Friday,", "4:00 p.m. - 5:00 p.m.; Friday,"],
      ["4:00 p.m. -5:00 p.m.", "4:00 p.m. - 5:00 p.m."],
      ["This program is in-person at Alviso Branch Library.", "This program is held in person at Alviso Branch Library."],
      ["Dr. Roberto Cruz Alum Rock library", "Dr. Roberto Cruz Alum Rock Library"],
      ["No registration required, supplies limited.", "No registration is required. Supplies are limited."],
      ["for a Hackathon led by", "for a hackathon led by"],
      ["such as Cybersecurity, Healthcare, or Sustainability.", "such as cybersecurity, healthcare, or sustainability."],
      ["Schedule 9:00-9:30 Team formation 9:30-12:45 Coding (3 hours 15 minutes) 12.45-1:15 Lunch 1:15-2:45 Coding & presentation prep (1 hour 30 minutes) 2:45-4:30 Presentation, Judging 4:30-4:50 Award ceremony 4:50-5:00 Wrap up Important information:", "Schedule: 9:00-9:30: Team formation; 9:30-12:45: Coding (3 hours 15 minutes); 12:45-1:15: Lunch; 1:15-2:45: Coding & presentation prep (1 hour 30 minutes); 2:45-4:30: Presentation, judging; 4:30-4:50: Award ceremony; 4:50-5:00: Wrap-up. Important information:"],
      ["Each month read a new book", "Each month, read a new book"],
      ["Our selection for upcoming months are as follows:", "Our selections for upcoming months are as follows:"],
      ["The Cia Book Club by Charlie English", "The CIA Book Club by Charlie English"],
      ["(341 pages) Oct 3", "(341 pages); Oct 3"],
      ["(400 pages) Nov 7", "(400 pages); Nov 7"],
      ["Learn basic Yoga routines, develop flexibility, relaxation and better health!", "Learn basic yoga routines and develop flexibility, relaxation and better health!"],
      ["A signed SJPL exercise waiver required for all participants", "A signed SJPL exercise waiver is required for all participants"],
      ["Sessions are taught by certified instructors and is structure to be", "Sessions are taught by certified instructors and are structured to last"],
      ["Sparksteam will provide Robotics Kits and laptops", "Sparksteam will provide robotics kits and laptops"],
      ["empowered and connected– no dance experience", "empowered and connected – no dance experience"],
      ["First 25 participants to arrive will be admitted.", "The first 25 participants to arrive will be admitted."],
      ["No registration available nor required.", "No registration is available or required."],
      [
        /Free\. No registration required\. (Bring your own mat\. For added comfort and support, you can bring [^.]+\.) (?:The first|First) (\d+) participants to arrive will be admitted\. No registration is available or required\./g,
        "Free. No registration is required or available. $1 The first $2 participants to arrive will be admitted.",
      ],
      ["sign a Exercise Program Waiver", "sign an Exercise Program Waiver"],
      ["limited Spanish skills and vice-versa", "limited Spanish skills and vice versa"],
      [
        "In this program, Spanish-proficient participants with limited English skills will share their linguistic and " +
          "cultural knowledge with English-proficient participants with limited Spanish skills and vice versa to create " +
          "a mutually enriching learning experience.",
        "Participants who are proficient in English or Spanish and know little of the other language will share their " +
          "languages and cultures. Both groups will learn from each other.",
      ],
      [
        "En este programa, los participantes con dominio del español y habilidades limitadas en inglés compartirán sus " +
          "conocimientos lingüísticos y culturales con participantes con dominio del inglés y habilidades limitadas en " +
          "español, y viceversa, para crear una experiencia de aprendizaje mutuamente enriquecedora.",
        "Las personas que dominan el inglés o el español y saben poco del otro idioma compartirán sus idiomas y culturas. " +
          "Cada grupo aprenderá del otro.",
      ],
      [
        "Cada grupo aprenderá del otro. Free. Registration requested but not required.",
        "Cada grupo aprenderá del otro. The program is free. The library encourages registration, which is optional.",
      ],
      [
        "Cada grupo aprenderá del otro. Free.",
        "Cada grupo aprenderá del otro. The program is free.",
      ],
      ["interaction with Kristina who has been trained", "interaction with Kristina, who has been trained"],
      ["an exhilarating volunteer- led Bollywood dance session!", "an exhilarating volunteer-led Bollywood dance session!"],
      ["with the Mt Pleasant Neighborhood Library!", "with the Mt. Pleasant Neighborhood Library!"],
      ["In this program kids in grades", "In this program, kids in grades"],
      ["fun and engaging Emoji art projects!", "fun and engaging emoji art projects!"],
      ["Todos Pueden Crear: Arte de Emojis Sábado,", "Todos Pueden Crear: Arte de Emojis. Sábado,"],
      ["inscribirse antes de las 15:00 p.m.", "inscribirse antes de las 15:00."],
      ["Nghệ Thuật Biểu Tượng Cảm Xúc Thứ Bảy,", "Nghệ Thuật Biểu Tượng Cảm Xúc. Thứ Bảy,"],
      ["3:00 chiều – 4:30 chiều Trong chương trình", "3:00 chiều – 4:30 chiều. Trong chương trình"],
      ["bằng tiếng anh.", "bằng tiếng Anh."],
      ["*While supplies last Share Your Story Share", "*While supplies last. Share Your Story: Share"],
      ["Special Thanks This event", "Special Thanks: This event"],
      ["such as: Setting up an email account, composing & sending emails, using email attachments; Web searches and basic data entry; Learning the basics of Microsoft Word and Excel and web-based productivity software such as Google Docs; Using the library's pay-for-print and photocopy machines; Using social networking services like Facebook; Downloading apps on your phone or tablet; And much more!", "such as setting up an email account, composing & sending emails, using email attachments; web searches and basic data entry; learning the basics of Microsoft Word and Excel and web-based productivity software such as Google Docs; using the library's pay-for-print and photocopy machines; using social networking services like Facebook; downloading apps on your phone or tablet; and much more!"],
      ["(Older siblings welcome) Free.", "(older siblings welcome). Free."],
      ["Drop-in the first Saturday", "Drop in the first Saturday"],
      ["commit to the full session • Anyone", "commit to the full session. • Anyone"],
      ["alongside a parent/guardian • No experience", "alongside a parent/guardian. • No experience"],
      ["No experience or special skills necessary To register,", "No experience or special skills necessary. To register,"],
      [
        "Drop-in every last Wednesday of each month to volunteer away your library fines at a rate of $20 per hour while helping the library maintain a clean and welcoming environment. Details and Requirements: • Must be able to commit to the full session. • Anyone under the age of 15 must volunteer alongside a parent/guardian. • No experience or special skills necessary.",
        "Drop in on the last Wednesday of each month to work off your library fines at a rate of $20 per hour while helping the library maintain a clean and welcoming environment. You must be able to stay for the full session. Anyone under 15 must volunteer with a parent or guardian. No experience or special skills are required.",
      ],
      [/\bLego\b/g, "LEGO"],
      ["Our volunteer will teach students to learn how to organize", "Our volunteer will teach students how to organize"],
      ["Supplies are limited, registration required.", "Supplies are limited; registration is required."],
      ["Sunday Crafternoon: calabazas decoradas ¡Así es!", "Sunday Crafternoon: calabazas decoradas. ¡Así es!"],
      ["LEGO by Alexander Lowe Amazing Vehicles by Rona Skene", "LEGO by Alexander Lowe; Amazing Vehicles by Rona Skene"],
      ["Conectarse a un hotspot / Wi-Fi", "Conectarte a un punto de acceso o a una red Wi-Fi"],
      ["Usar Chromebooks / computadoras", "Usar Chromebooks o computadoras"],
      ["Encontrar e inscribirse en clases de la biblioteca", "Encontrar clases de la biblioteca e inscribirte en ellas"],
      ["Usar aplicaciones de la biblioteca; Teléfono móvil;", "Usar aplicaciones de la biblioteca; Usar un teléfono móvil;"],
      ["Si no puede asistir a su cita, llame y cancele.", "Si no puedes asistir a tu cita, llama para cancelarla."],
      ["no falten a sus citas. Gratis. Se requiere registro. Para registrarse, llame al", "no falten a sus citas. Gratis. Se requiere inscripción. Para inscribirte, llama al"],
      [/Se recomienda el registro\. Llame para registrarse para una cita de (\d+) minutos\./g, "Se recomienda inscribirse. Llama para reservar una cita de $1 minutos."],
      ["Incluye ayuda con verificación de historial laboral y otros documentos esenciales para tu contratación;", "Incluye ayuda con la verificación del historial laboral y otros documentos esenciales para tu contratación."],
      ["A lecture series presented by the Delphian Study Club - providing the opportunity for lifelong learning and friendship via lectures and events.", "The Delphian Study Club presents this lecture series to encourage lifelong learning and friendship."],
      ['"Meet the Instruments & Meet the Dynasties", will focus', '"Meet the Instruments & Meet the Dynasties," will focus'],
      ["Introductory class with series guest lecturer, Debora Rosengaus - Get ready, 'cause here we go!", "Introductory class with series guest lecturer Deborah Rosengaus;"],
      ["For those who already have experience using Cricut, they are welcome to register to use a machine independently to cut out their designs.", "If you already have Cricut experience, you can register to use a machine independently to cut out your designs."],
      ["Individuals or groups up to 3 people can register for the program.", "Individuals or groups of up to 3 people can register for the program."],
      ["In this hands-on Green Roots Collective workshop series", "In this hands-on GreenRoots Collective workshop series"],
      ["Get ready to celebrate Thanksgiving by enjoying a Thanksgiving story and fun, Thanksgiving craft!", "Celebrate Thanksgiving with a story and a craft!"],
      [/\bGarage Band\b/g, "GarageBand"],
      ["Sử dụng GarageBand Thứ Bảy,", "Sử dụng GarageBand. Thứ Bảy,"],
      ["Spin the Wheel for free prize and Giveaways; Passport Activity, ", "Spin the wheel for a free prize and giveaways. For the passport activity, "],
      [/complete minimum of (\d+) activities to Spin the Wheel or special prize;/g, "complete at least $1 activities to spin the wheel or receive a special prize."],
      ["special prize. Friends of Cambrian Library mini book sale; Cake, Treats, and other refreshments. Share Your Story Share", "special prize. There will also be a Friends of Cambrian Library mini book sale, plus cake, treats, and other refreshments. Share"],
      ["hideout in a mall department store", "hide out in a mall department store"],
      [/\bMaul of the Dead\b/gi, "Maul of the Dead"],
      ["This show is open to a 10 years-of-age+ audience,", "This show is open to ages 10 and up,"],
      ["Each week of STEM brings a new set of tasks to challenge us. Each week of STEM brings a new set of tasks to challenge us.", "Each week of STEM brings a new set of tasks to challenge us."],
      [/for a prize \(while supplies last!?\)\.? Themes vary each week\. Free\. No registration required\. While supplies last\./g, "for a prize while supplies last. Themes vary each week. Free. No registration required."],
      [/(The event will occur on Saturdays): (\d{1,2}\/\d{1,2}), and (\d{1,2}\/\d{1,2}) at (\d{1,2}:\d{2}) p\.\s*m\./g, "$1, $2 and $3, at $4 PM."],
      ["Runtime: 1 hour 30 minutes This program", "The film runs 1 hour and 30 minutes. This program"],
      ["organic foods, everyday chemicals, how they affect our health and environment, and simple ways", "organic foods, how everyday chemicals affect our health and the environment, and simple ways"],
      [/Light refreshments and a (\$\d+(?:,\d{3})*(?:\.\d{2})?) gift card will be raffled\./g, "There will be light refreshments and a raffle for a $1 gift card."],
      ["Want to know how your Brain works?", "Want to know how your brain works?"],
      [
        "This week our volunteer Emily will introduce the topic of Brain Lateralization -- Did you know you have two sides of your brain? Come for an engaging story-time style lecture about the two halves of your brain and showcase your learning through an art project at the end!",
        "This week, volunteer Emily will introduce brain lateralization in a storytime-style talk about the two halves of the brain. Then show what you learned in an art project.",
      ],
      ["They will ask questions about the books being read to encourage reading comprehension.", "The reading buddy will ask questions about the books to help children understand what they read."],
      [/(interaction with [\p{L}-]+) who has been trained/gu, "$1, who has been trained"],
      ["Availability of Reading Buddies is on a first-come, first-served basis.", "Reading Buddies are available on a first-come, first-served basis."],
      [
        "Our Teens Reach volunteers will be hosting an in-person toy drive where you can drop off new toys that will be donated to a local community organization. Please bring new toys in their original packaging, without gift wrap.",
        "Teens Reach volunteers will collect new toys in person for a local community organization. Bring new, unwrapped toys in their original packaging.",
      ],
      ...SJPL_READING_SESSION_EDITS,
      SJPL_CHILD_TICKET_EDIT,
      SJPL_COMMUNITY_ROOM_SEATING_EDIT,
      ...SJPL_STORYTIME_TICKET_EDITS,
      [/This intensive, (\d+-day series)/g, "This intensive $1"],
      ["Priority given to registrants followed by walk-ins.", "Registered participants have priority, followed by walk-ins."],
      [
        /Some art supplies will be provided \(sketch paper, HB pencils, and erasers\),? or you may bring your own\./g,
        "The library provides some art supplies (sketch paper, HB pencils, and erasers). You may bring your own instead.",
      ],
      [
        "Learn how to: Open an email account; Connect to Wi-Fi/hotspots; Use laptops/Chromebooks; Use Microsoft Office; Fill out simple forms online; Use social media; Navigate the SJPL website. And more!",
        "Learn to open an email account, connect to Wi-Fi or a hotspot, use laptops or Chromebooks, and work in Microsoft Office. A mentor can also help you fill out simple forms online, use social media, and navigate the SJPL website.",
      ],
      [
        "Tech mentoring and computer 1-on-1 assistance. A volunteer tech mentor / computer coach will be available to help customers increase their computer skills.",
        "A volunteer tech mentor offers 1-on-1 help with computer skills.",
      ],
      ["Our tech mentor is available on a drop-in schedule.", "You can drop in for help from the tech mentor."],
      [
        "From the basics to somewhat beyond, volunteer tech mentors are here to help with thoughtful advice and problem-solving. We will do our best to assist you with your tech dilemmas.",
        "Volunteer tech mentors can help with basic tasks and more advanced troubleshooting.",
      ],
      ["Do you enjoy working with knitting, crocheting, or tatting?", "Do you enjoy knitting, crocheting, or tatting?"],
      ["all kinds of hand needle crafts", "all kinds of needlework"],
      ["sink the 8 ball at a game of pool", "sink the 8 ball in a game of pool"],
      [
        /Mon\., November (\d+)rd: Buzz Off Tue\., November (\d+)th: Hovercraft Wed\., November (\d+)th: Stop Motion Animation/g,
        "Monday, November $1: Buzz Off. Tuesday, November $2: Hovercraft. Wednesday, November $3: Stop Motion Animation.",
      ],
      [/Sign-in sheet available at the Info desk (\d+ minutes before the program starts)\./g, "The sign-in sheet is available at the information desk $1."],
      ["All individuals (of any age) attending need to sign-in.", "Everyone who attends must sign in."],
      [/family-friendly, volunteer ((?:drop-in )?event where participants)/g, "family-friendly volunteer $1"],
      ["Reminder: This is NOT a craft to take home. All dog toys are created for donation to local shelters!", "All dog toys made at the event go to local shelters."],
      ["If you are here to Volunteer Away Your Fines, please be sure to bring your library card and sign in so that we can track your hour(s.)", "To take part in Volunteer Away Your Fines, bring your library card and sign in so the library can track your hours."],
      [
        /Register to take part in this opportunity to Volunteer Away Your Fines at a rate of (\$\d+(?:\.\d{2})?) per hour\./g,
        "Sign up to volunteer. The library credits $1 toward your fines for each hour you volunteer.",
      ],
      [
        /Volunteers must commit to the full session \((\d{1,2}:\d{2} [AP]M) [-–] (\d{1,2}:\d{2} [AP]M)\)\./g,
        "Volunteers must commit to the full session, from $1 to $2.",
      ],
      ["gaining service hours for school/work", "gaining service hours for school or work"],
      [
        /^Every now and then, libraries need a little extra love from the communities they serve\. Register to volunteer away your library fines at a rate of (\$\d+(?:\.\d{2})?) per hour by helping us tidy and clean the Evergreen library as a Branch Buddy\. This is a perfect opportunity for anyone interested in volunteering away their library fines or gaining service hours for school or work\. You do not need to have fines to participate\./g,
        "Register to help clean Evergreen Library as a Branch Buddy. You can work off library fines at $1 per hour or earn service hours for school or work. You can volunteer even if you have no fines.",
      ],
      [
        /Details and Requirements: Must be able to commit to the full session; Anyone under the age of (\d+) must volunteer with a parent\/guardian; No experience or special skills are necessary; Training and supplies will be provided\./g,
        "Volunteers must commit to the full session. Anyone under $1 must volunteer with a parent or guardian. No experience or special skills are needed. Training and supplies are provided.",
      ],
      [
        /^Come volunteer away your library fines at a rate of (\$\d+(?:\.\d{2})?) per hour by helping us tidy and clean the library as a Branch Buddy! This is a perfect opportunity for anyone interested in volunteering away their library fines or gaining service hours for school or work\. You do not need to have fines to participate!/g,
        "Work off library fines at $1 per hour by helping clean and tidy the library as a Branch Buddy. You can also earn service hours for school or work. You can volunteer even if you have no fines.",
      ],
      [
        /^Join your community to help your Cambrian Branch Library\. Take part in this opportunity to Volunteer Away Your Fines at a rate of (\$\d+(?:\.\d{2})?) per hour\. This is a perfect opportunity for anyone who is interested in volunteering away their library fines or gaining service hours for school or work, or who just wants to volunteer\./g,
        "Volunteer at Cambrian Branch Library to work off library fines at $1 per hour, earn service hours for school or work, or simply help out.",
      ],
      ["For more information email ", "For more information, email "],
      [/Anyone under the age of (\d+) must volunteer alongside a parent\/guardian; No experience or special skills necessary; Training and supplies will be provided\./g, "Anyone under $1 must volunteer with a parent or guardian. No experience or special skills are needed. Training and supplies will be provided."],
      [
        /Details and Requirements: Must be able to commit to a (\d+)-minute session; Anyone under the age of (\d+) must volunteer alongside a parent\/guardian; No experience or special skills necessary; Supplies will be provided\./g,
        "Volunteers must commit to the full $1-minute session. Anyone under $2 must volunteer with a parent or guardian. No experience or special skills are needed. The library provides supplies.",
      ],
      [
        /Other special projects as needed\. Details and Requirements: Must be able to commit to the full session; Anyone under the age of (\d+) must volunteer alongside a parent\/guardian; No experience or special skills necessary\./g,
        "Other special projects as needed. Volunteers must commit to the full session. Anyone under $1 must volunteer with a parent or guardian. No experience or special skills are needed.",
      ],
      [
        /Details and Requirements: Must be able to commit to the full session; (?=Anyone under \d+ must volunteer with a parent or guardian\.)/g,
        "Volunteers must commit to the full session. ",
      ],
      [
        "Details and Requirements: Must be able to commit to the full session; At this event, we kindly ask that only families participate as volunteers. Thank you for understanding.",
        "Volunteers must commit to the full session. The library asks that only families volunteer at this event.",
      ],
      [
        `Volunteers will be responsible for: ${SJPL_BRANCH_BUDDY_TASKS} This is a perfect opportunity for families interested in volunteering away their library fines.`,
        SJPL_BRANCH_BUDDY_TASK_COPY,
      ],
      [
        `Volunteers will be responsible for: ${SJPL_BRANCH_BUDDY_TASKS} This is a perfect opportunity for anyone interested in volunteering away their library fines.`,
        SJPL_BRANCH_BUDDY_TASK_COPY,
      ],
      [
        `Volunteers will help with: ${SJPL_BRANCH_BUDDY_TASKS} This is a perfect opportunity for anyone interested in volunteering away their library fines.`,
        SJPL_BRANCH_BUDDY_TASK_COPY,
      ],
      [
        /^Every now and then, libraries need a little extra love from the communities they serve\. You can volunteer away your library fines at a rate of (\$\d+(?:\.\d{2})?) per hour while helping the library maintain a clean and welcoming environment\.(?= Volunteers will clean book covers[^.]*\. They will also use disinfecting wipes[^.]*\. Volunteers must commit to the full session\. Anyone under \d+ must volunteer with a parent or guardian\.)/g,
        "Help keep the library clean and welcoming. The library credits $1 toward your fines for each hour you volunteer.",
      ],
      [
        /Every now and then, libraries need a little extra love from the communities they serve\. Volunteer away your fines at a rate of (\$\d+(?:\.\d{2})?) per hour while helping the library maintain a clean and welcoming environment\.(?= Volunteers will be responsible for: Bookshelves – Dust shelves and organize library materials\.)/g,
        "Help keep the library clean and welcoming. The library credits $1 toward your fines for each hour you volunteer.",
      ],
      [SJPL_KING_FINES_TASKS, SJPL_KING_FINES_TASK_COPY],
      [SJPL_KING_FINES_TASKS.replace("etc. Book cover", "etc.; Book cover"), SJPL_KING_FINES_TASK_COPY],
      [
        "Join us for a free, fun-filled program with arts, crafts & more! All supplies will be provided. All ages are welcome and no registration is required.",
        "Drop in for free arts, crafts, and more. All supplies are provided. All ages are welcome, and no registration is required.",
      ],
      [
        `Volunteers will be responsible for: Cleaning toys and furniture in the children's area. Other activities may include any of the following: ${SJPL_BRANCH_BUDDY_TASKS} This is a perfect opportunity for anyone interested in volunteering away their library fines.`,
        "Volunteers will clean toys and furniture in the children's area. Other tasks may include cleaning book covers with disinfecting wipes, dusting shelves, and organizing library materials. Volunteers may also use disinfecting wipes on computer mice and mouse pads, clear dust and debris with compressed air, or check books for damage such as torn pages or pen marks.",
      ],
      [
        /To register, please call ([\d()-]+(?: [\d()-]+)*) or email ([\w.+-]+@sjlibrary\.org), to allow us to plan for your visit\./g,
        "To register, call $1 or email $2 so the library can plan for your visit.",
      ],
      [
        "Pre-registration required. This is a perfect opportunity for anyone interested in volunteering away their library fines.",
        "This session requires advance registration.",
      ],
      ["A signed SJPL exercise waiver is required for all participants -- to be provided on site.", "A signed SJPL exercise waiver is required for all participants. The library will provide the form on site."],
      ["Join us for a captivating journey celebrating Filipino American History Month during our special storytime and Parol lantern making craft at the library.", "Celebrate Filipino American History Month at the library with a special storytime and a chance to make a parol lantern."],
      [
        "Registered participants can choose a design from Thingiverse, Printables, or provide their own design.",
        "Registered participants can choose a design from Thingiverse or Printables, or provide their own.",
      ],
      [
        "Also, please be aware that: Designs must be able to be loaded and saved",
        "Designs must be able to be loaded and saved",
      ],
      [/Designs must be in(?: an)?\. Stl (?:file )?format/g, "Designs must be in .stl format"],
      ["Your. Stl file (or a link to your. Stl file", "Your .stl file (or a link to your .stl file"],
      ["will be not accepted for print.", "will not be accepted for printing."],
      ["o un guardian.", "o un guardián."],
      ["the free Stop Motion app in advance.", "the free Stop Motion Studio app in advance."],
      ["simple stop motion animations using small toys and paper", "simple stop-motion animations using small toys and paper"],
      [
        "Learn how to use the Stop Motion Studio app to make simple stop-motion animations using small toys and paper. iPad devices will be provided to all participants.",
        "Learn to make simple stop-motion animations with small toys, paper, and the Stop Motion Studio app. Each participant will have an iPad to use.",
      ],
      ["The theme of all five classes in November is Thanksgiving/Fall:", "The theme of all five classes in November is Thanksgiving and fall."],
      ["Thanksgiving/Autumn props and characters", "Thanksgiving and autumn props and characters"],
      [/(November \d{1,2}(?: and \d{1,2})?) - (?=Introduction to Stop-Motion Animation|Creating the Thanksgiving Story|Filming the Movie|Finishing the Movie)/g, "$1: "],
      [
        /There will be a variety of play-based, manipulative-based math puzzles and games for students in grades K\s*-\s*(\d+) and their parents(?:\/caregiver| or caregivers)\./g,
        "Students in grades K-$1 and their parents or caregivers can try hands-on math puzzles and games.",
      ],
      [
        /The festival will be open for (\d+) hours?, during which time kids will get to explore the festival at their own pace, choosing where they want to go and for how long they want to do each activity\./g,
        "During the $1-hour festival, kids can explore at their own pace, choosing which activities to try and how long to spend on each.",
      ],
      [
        "Our English Language Learners (ELL) Conversation Club offers a respectful environment for adult learners of English to practice their English-speaking & conversation skills used in everyday settings. All levels of English-speaking skills are welcome!",
        "Our English Language Learners (ELL) Conversation Club gives adults a respectful setting to practice everyday English conversation. All skill levels are welcome.",
      ],
      [
        "The presenter is bilingual in both English and Chinese Mandarin. Other English language learners are welcome.",
        "The presenter speaks English and Mandarin Chinese. English learners who speak other languages are welcome, too.",
      ],
      ["such as laptops, smartphones, e-readers, etc.", "such as laptops, smartphones, and e-readers."],
      [/Duplo bricks are also available for (?:our younger friends|younger children)\./g, "DUPLO bricks are also available for younger children."],
      [
        "Your own body makes the artwork in this classic Thanksgiving craft! Transform your hand into a turkey, then decorate to make a card where you can share the things you're grateful for.",
        "Use your hand to make a turkey in this classic Thanksgiving craft. Decorate your card and share what you're grateful for.",
      ],
      ["Please check the website event listing for possible date cancellations and library holidays.", "Check the event listing for cancellations and library holidays."],
      ["Come learn to play chess, or just play a game!", "Learn to play chess or join a game."],
      [
        "Participants will practice basic conversation in day-to-day life at the Calabazas Library. " +
          "We will work on vocabulary and review basic sentence structures. For adults who need more practice and are not fluent in English. Knowledge of English is needed.",
        "Practice everyday English conversation, build vocabulary, and review basic sentence structures at Calabazas Library. " +
          "The class is for adults who know some English and need more speaking practice.",
      ],
      [
        "Participants can choose a design from Thingiverse, or provide their own design. " +
          "Designs must be in .stl format and able to be emailed or provided on a USB drive.",
        "Choose a design from Thingiverse or use your own. " +
          "Submit the .stl file by email or on a USB drive.",
      ],
      [
        "Join us for beginner & intermediate chess! Whether you're brand new to the game or looking to sharpen your skills, you're invited to learn and play chess in a relaxed, supportive environment. " +
          "Walk-ins are welcome, and all materials are provided. Free. No registration required.",
        "Beginners and intermediate players can learn and play chess in a relaxed, supportive setting. " +
          "The library provides all materials. Walk in for free without registering.",
      ],
      [/(\d{1,2}\/\d{1,2}) - Straw Airplane Challenge\.?$/g, "$1: Straw Airplane Challenge."],
      ["playing Pokemon, trading cards", "playing Pokémon, trading cards"],
      ["by David Talbot No registration needed.", "by David Talbot. No registration is needed."],
      [/\bAR Trepreneur(?=: Teen Craft Fair\b| (?:entrepreneur )?program\b)/g, "ARTrepreneur"],
      ["featured at this Fair have complete the ARTrepreneur", "featured at this fair have completed the ARTrepreneur"],
      ["completed the ARTrepreneur entrepreneur program", "completed the ARTrepreneur program"],
      ["Earthwise Pens We are a business who believes", "At Earthwise Pens, we believe"],
      ["Scheduled Vendors Fuzzy and Fluffy Fuzzy and Fluffy will be selling", "Fuzzy and Fluffy is among the scheduled vendors and will sell"],
      ["Keychain items like the mini octopus, mushroom pops, and mini chickens.", "Its keychains include mini octopuses, mushroom pops, and mini chickens."],
      ["Green Apple Boutique Welcome to Green Apple Boutique!", "Welcome to Green Apple Boutique!"],
      ["expand our inventory to cute stationary", "expand our inventory to cute stationery"],
      ["Lils Creations Lils Creations features", "Lils Creations features"],
      ["Calderon & Co Calderon & Co Logo This endeavor", "Calderon & Co's business"],
      ["Aydraw Art Ay Draw Logo Aydraw Art crafts & creations", "Aydraw Art's crafts and creations"],
      ["The Fair will be held during the TeenHQ Theater Production.", "The fair takes place during the TeenHQ Theater Production."],
      ["to fidget or imagine new, forbearing the spontaneous horrors", "to fidget or imagine new things, staving off the spontaneous horrors"],
      ["Aydraw Art's crafts and creations take the ease- and add some style. We create practical trinkets", "Aydraw Art makes practical trinkets"],
      ["and so much more all to inspire your creative flame!", "and more to inspire your creativity!"],
      ["For reasonable prices add some bling", "For reasonable prices, add some bling"],
      ["from flowers, coasters, plants and more that can be used for many different purposes.", "including flowers, coasters, and plants."],
      ["from whales to bees to kirby", "from whales to bees to Kirby"],
      ["Meghna's nails brings beauty in details!", "Meghna's Nails brings beauty to the details!"],
      [/Celebrating (\d+ years of SJPL TeenHQ)$/g, "Celebrating $1."],
      ["Two Tiny Potatoes Selling yarn-crafted items", "Two Tiny Potatoes sells yarn-crafted items"],
      ["Forever Flowers Forever Flowers Logo Forever Flowers blends", "Forever Flowers blends"],
      ["Yellowbunny Crochets Yellowbunny Crochets Logo Yellowbunny Crochets sells", "Yellowbunny Crochets sells"],
      ["Meghna's Nails Meghna's Nails Logo Meghna's nails sells handmade press on nails.", "Meghna's Nails sells handmade press-on nails."],
      ["painted with gel Polish", "painted with gel polish"],
      [
        "Join us for a Dungeons & Dragons session that will be built around the magical world of Mathema, where math problems are as numerous as the creatures you will encounter in this interactive and immersive adventure that will help young patrons practice math. Each session will cover different grade-level math concepts. And math problems will be customized according to the grade level(s) of participants.",
        "Join us for a Dungeons & Dragons session set in the magical world of Mathema, where math problems are as numerous as the creatures you'll encounter. Young patrons can practice math during the interactive adventure. Each session covers different math concepts, with problems tailored to participants' grade levels.",
      ],
      ["Tinker CAD or SketchUp", "Tinkercad or SketchUp"],
      ["a 3D printed giveaway upon participation.", "a 3D-printed giveaway for taking part."],
      [
        "This program, presented by a knowledgeable volunteer, will be a presentation on the basics of the 3D printing process and an opportunity for Q&A.",
        "A volunteer will explain the basics of 3D printing and answer questions.",
      ],
      [
        "Aprende sobre los alimentos orgánicos, los químicos que usamos diariamente, cómo afectan nuestra salud y el medio ambiente, y descubre maneras sencillas de reducir nuestro impacto ambiental.",
        "Aprende sobre los alimentos orgánicos, los químicos que usamos diariamente y cómo afectan nuestra salud y el medio ambiente. Descubre maneras sencillas de reducir nuestro impacto ambiental.",
      ],
      ["marcadores Sharpie de colores, piensa en cuál es tu comida reconfortante.", "marcadores Sharpie de colores. Piensa en cuál es tu comida reconfortante."],
      [
        "This program was brought to you by the San Jose Legacy Youth Foundation. Part of the STEM Sundays Programming at Alviso Branch Library.",
        "The San Jose Legacy Youth Foundation presents this program as part of STEM Sundays at Alviso Branch Library.",
      ],
      ["and their parents/caregiver.", "and their parents or caregivers."],
      [
        "English Language Learners are invited to low-intermediate friendly lessons at the Rose Garden Branch Library.",
        "The Rose Garden Branch Library offers lessons for low-intermediate English language learners.",
      ],
      ["nuestras clases para intermedio bajo", "nuestras clases de nivel intermedio bajo"],
      [
        "The Rose Garden Branch Library offers lessons for low-intermediate English language learners. Lessons will be taught by an experienced ELL teacher. Free.",
        "Take free, low-intermediate English lessons from an experienced English language teacher at the Rose Garden Branch Library.",
      ],
      [
        "Invitamos a las personas interesadas en aprender inglés a participar en nuestras clases de nivel intermedio bajo en la Biblioteca Rose Garden. Las lecciones serán impartidas por un docente experimentado de ELL. Gratis.",
        "Un docente con experiencia en la enseñanza de inglés imparte clases gratuitas de nivel intermedio bajo en la Biblioteca Rose Garden.",
      ],
      ["Enjoy classic anime from the past, new series from today, and make new friends!", "Watch classic anime and newer series while making new friends!"],
      [
        "Watch classic anime and newer series while making new friends! Participants are welcome to drop in anytime during our program. We hope to see you there! Free. No registration required.",
        "Drop in anytime during the program to watch classic and newer anime series and meet other fans. It's free, and no registration is required.",
      ],
      ["a new STEAM adventure, from robots to engineering to science to making.", "a new hands-on STEAM activity in robotics, engineering, or science."],
      ["Thanksgiving themed button making activity", "Thanksgiving-themed button-making activity"],
      ["ALL materials will be provided.", "All materials will be provided."],
      ["Knitting, crochet, embroidery, felt, or your latest fiber arts project all are welcome.", "Bring your knitting, crochet, embroidery, felting, or another fiber arts project."],
      ["Ages 8 and up, younger children are welcome with adult supervision.", "The program is for ages 8 and up. Younger children are welcome with adult supervision."],
      [
        "Get ready to celebrate Thanksgiving by attending our Thanksgiving storytime at the library. Children can immerse themselves in Thanksgiving stories and festive fun. Storytime is designed to accommodate a mix of ages and invites the entire family to participate in early literacy activities such as stories, songs, rhymes, fingerplays, and movement activities. Storytime is a fun and interactive experience for the whole family that promotes the joys of reading and learning for all ages. This program is geared for children of all ages and their parents/caregivers! This program is developed to align with the Early Education Quality Standards.",
        "Celebrate Thanksgiving with stories at the library. Children of all ages and their families can enjoy stories, songs, rhymes, fingerplays, and movement that build early literacy and encourage a love of reading. The program was developed to align with the Early Education Quality Standards.",
      ],
      ["Tech help available in English and Vietnamese.", "Tech help is available in English and Vietnamese."],
      [
        "Join us every Sunday at 1:00 p.m. at the Joyce Ellington Branch for a fun afternoon of board games! Choose from our large selection of games, including exciting new favorites and classic games that are fun for all ages.",
        "Play board games at the Joyce Ellington Branch every Sunday at 1:00 p.m. Choose from a large selection of new and classic games for all ages.",
      ],
      ["particularly within a workplace and classroom setting", "particularly in workplaces and classrooms"],
      ["greater compassion and altruism toward oneself and others", "greater compassion and altruism toward themselves and others"],
      [
        "Gain a new perspective into the benefits of meditation, combining modern research with ancient wisdom; Develop new strategies to manage stress, making it a friend over an enemy; Learn practices to cultivate more compassion, and improve mood and relationships; Practice individually and in groups, and begin to integrate these activities into your daily life.",
        "Explore the benefits of meditation through modern research and ancient wisdom. Develop new ways to manage stress and make it work for you. Learn practices to cultivate compassion and improve your mood and relationships. Practice on your own and in groups, then begin to make these activities part of your daily life.",
      ],
      [
        "Participants should be familiar with bridge terminology and have experience in playing the hand as instructions or assistance will not be provided.",
        "Participants should know bridge terminology and have experience playing a hand. No instruction or assistance will be provided.",
      ],
      ["Seating is limited; registration required.", "Seating is limited, and registration is required."],
      [/Recommended for children ages (\d+) (?:[–-]|to) (\d+) years old\./g, "Recommended for children ages $1–$2."],
      ["to choose kindness Families are invited", "to choose kindness. Families are invited"],
      [
        /Free, no registration required, all materials will be provided(?:\.|$)/g,
        "Free. No registration is required. All materials will be provided.",
      ],
      [
        "Work one-on-one with an experienced writing instructor who will help you craft and revise your PIQs that avoid common mistakes and showcase the best of who you are to the admissions team.",
        "Work one-on-one with an experienced writing instructor to craft and revise your PIQs, avoid common mistakes, and show the admissions team your strengths.",
      ],
      [
        "This workshop will be facilitated by High School volunteers with Speech & Debate experience.",
        "High school volunteers with speech and debate experience will lead the workshop.",
      ],
      [
        "¿Necesitas ayuda con tu resumen (currículum)? ¿Necesita ayuda para buscar oportunidades de empleo?",
        "¿Necesita ayuda con su currículum o para buscar oportunidades de empleo?",
      ],
      ["Crear o actualizar tu resumen (currículum)", "Crear o actualizar su currículum"],
      ["Llenar formas de solicitudes de trabajo", "Completar formularios de solicitud de empleo"],
      [/\ben Serv Safe \([Tt]arjeta para manipuladores de alimentos\)/g, "en ServSafe (tarjeta para manipuladores de alimentos)"],
      [
        "El personal de la biblioteca estará allí para guiarte en todo, pero serás tú quien controle la computadora.",
        "El personal de la biblioteca le guiará. Usted manejará la computadora.",
      ],
      [
        "They can assist you with basic tech issues, such as: Setting up an email account, composing & sending emails, using email attachments; " +
          "Web searches and basic data entry; Learning the basics of Microsoft Word and Excel and web-based productivity software such as Google Docs; " +
          "Using the library's pay-for-print and photocopy machines; Downloading apps on your phone or tablet; And much more!",
        "They can help you set up an email account, write and send emails, use attachments, search the web, and enter data. " +
          "They can also help you learn the basics of Microsoft Word, Excel, or web tools such as Google Docs, " +
          "use the library's pay-for-print and photocopy machines, or download apps on your phone or tablet.",
      ],
      ["In this full day workshop with the Power Beans Foundation", "In this full-day workshop with the Power Beans Foundation"],
      SJPL_VEXCODE_EDIT,
      [
        "participants will get hands-on experience building and programming robots and will learn: Robot design and engineering principles; " +
          "Hands on VEX V5RC Robot Building; Programming with VEXcode; Teamwork and Collaboration skills. " +
          "Participants will work in teams to build their robots, program them, and showcase their robot in a friendly competition towards the end of the program.",
        "participants will learn the principles of robot design and engineering, along with teamwork and collaboration skills. " +
          "Teams will build VEX V5RC robots, program them with VEXcode, and showcase them in a friendly competition near the end.",
      ],
      [
        "Requirements: Lunch is scheduled in the middle from noon to 12:30 p.m. Please bring your own lunch. A signed waiver will be required before participating in this program. Copies will be emailed and available upon arrival.",
        "Lunch is from noon to 12:30 p.m. Please bring your own lunch. Participants need a signed waiver before taking part. Copies will be emailed and available on arrival.",
      ],
      ["Copies will be emailed and available on arrival.", "You'll receive a copy by email. Copies will also be available when you arrive."],
      ["Registration: Registration is required. Registered participants will receive a detailed agenda of the program.", "Registration is required. Registered participants will receive a detailed agenda."],
      ["Registration opens November 4, 2026 at 9 a.m.", "Registration opens November 4, 2026, at 9 a.m."],
      [
        "Storytime is a fun and interactive experience designed to accommodate a mix of ages and invites the entire family to participate in early literacy activities",
        "Storytime is a fun and interactive experience for a mix of ages. The whole family can take part in early literacy activities",
      ],
      ["one-on-one or small group interaction", "one-on-one or small-group interaction"],
      [
        "Earn community service credit while supporting the library by assisting with library programs, promotion, and representing the library's teen point-of-view.",
        "Earn community service credit by helping with library programs and promotion and representing teens' perspectives.",
      ],
      ["Up to 5 teens at a time can use the space to utilize our", "Up to 5 teens at a time can use our"],
      ["Each machine and other materials have limitations and time requirements.", "Equipment and materials have limits and time requirements."],
      ["Please un-register yourself if you find you're unable to attend at a later date.", "Please cancel your registration if you can no longer attend."],
      [
        "Learn how to code using Swift Playgrounds. Participants will be introduced to the Swift Playgrounds app",
        "Learn to code with Swift Playground. Participants will be introduced to the app",
      ],
      ["get help with their homework/school enrichment", "get help with homework or school enrichment"],
      [
        /Need help with your homework or a subject in school\? Students in kindergarten through (\d+th) grade can come to Joyce Ellington Branch Library on Wednesdays from (\d+) to (\d+) pm to get free assistance\. Students can get help with homework or school enrichment or use our Study Room as a space to work on school projects independently\. Free\. No registration required\./g,
        "Students in kindergarten through $1 grade can get free help with homework and enrichment activities at Joyce Ellington Branch Library on Wednesdays from $2 to $3 PM. " +
          "They can also work independently on school projects in the study room. No registration is required.",
      ],
      [/\b(November \d{1,2}) - Coffee Filter Turkey craft\.?(?=$| Free\.)/g, "On $1, make a coffee filter turkey."],
      ["Ofrecemos asistencia gratuita en: Creación de un currículum", "Ofrecemos asistencia gratuita con las siguientes tareas. Creación de un currículum"],
      ["Búsqueda de Oportunidades de Empleo -", "Búsqueda de oportunidades de empleo -"],
      ["Llenado de Formularios de Solicitud -", "Llenado de formularios de solicitud -"],
      ["Técnicas y Consejos para Entrevistas -", "Técnicas y consejos para entrevistas -"],
      ["Práctica para el Examen Escrito de Manejo -", "Práctica para el examen escrito de manejo -"],
      [
        "Ofrecemos asistencia gratuita con las siguientes tareas. Creación de un currículum y una carta de presentación - Destaca tus habilidades y experiencia con documentos profesionales que abran puertas.",
        "Ofrecemos asistencia gratuita para preparar un currículum y una carta de presentación que destaquen tus habilidades y experiencia.",
      ],
      ["Búsqueda de oportunidades de empleo - Te guiamos", "Te guiamos"],
      [
        "Llenado de formularios de solicitud - Incluye ayuda con la verificación del historial laboral y otros documentos esenciales para tu contratación.",
        "Te ayudamos a completar solicitudes, verificar tu historial laboral y preparar otros documentos esenciales para tu contratación.",
      ],
      [
        "Técnicas y consejos para entrevistas - Aprende cómo responder con confianza, qué decir, qué evitar y cómo causar una excelente impresión.",
        "Recibe consejos para responder con confianza en las entrevistas y saber qué decir, qué evitar y cómo causar una excelente impresión.",
      ],
      [
        "Práctica para el examen escrito de manejo - Prepárate con materiales y preguntas de práctica para aprobar tu examen.",
        "Prepárate para el examen escrito de manejo con materiales y preguntas de práctica.",
      ],
      ["It can also help them reach academic success.", "It can also help them succeed in school."],
      [
        "Presented by Jessica, a Certified Yoga Instructor.",
        "Jessica, a certified yoga instructor, leads the class.",
      ],
      [
        /Optional: Bring (\d+) yoga blocks and a small\/medium blanket or pillow for additional comfort and support\./g,
        "For added comfort and support, you can bring $1 yoga blocks and a small or medium blanket or pillow.",
      ],
      ["Did you just clean out your room and ended up with", "Did you just clean out your room and end up with"],
      [
        "Come bring in your clean, gently-loved fandom merchandise to find them new homes and keep them out of landfills!",
        "Bring your clean, gently used fandom merchandise to give it a new home and keep it out of landfills!",
      ],
      ["all materials must be rated PG-13 and under.", "all materials must be rated PG-13 or lower."],
      ["an LGBTQ+ friendly space", "an LGBTQ+-friendly space"],
      ["available to browse and checkout.", "available to browse and check out."],
      ["Café Queer ¡La alegría queer estará presente", "¡La alegría queer estará presente"],
      [
        "We may cancel some meetings due to school/holiday breaks or volunteer unavailability.",
        "We may cancel some meetings during school or holiday breaks, or if volunteers are unavailable.",
      ],
      [
        /This program is for tweens and teens, ages (\d+-\d+)\. Held in Study Room (\d+)\./g,
        "This program is for tweens and teens ages $1. We'll meet in Study Room $2.",
      ],
      [
        /Please note our equipment can only accommodate (\d+) players at a time\./g,
        "The equipment can accommodate up to $1 players at a time.",
      ],
      SJPL_CAPACITY_COUNT_EDIT,
      [
        "connect and find/lend support to other parents in the Rose Garden and Downtown San Jose area.",
        "connect with other parents in the Rose Garden and Downtown San Jose area and support one another.",
      ],
      [
        "Come and practice speaking English with a friendly group in the library. We will practice vocabulary for everyday activities, listening skills, reading skills, and speaking skills.",
        "Practice everyday English vocabulary, listening, reading, and speaking with a friendly group at the library.",
      ],
      [
        "Our reading buddy will listen to children and help them build confidence in their ability to read. The reading buddy will ask questions about the books to help children understand what they read.",
        "The reading buddy listens and asks questions about the books to help children understand what they read and build confidence.",
      ],
      [
        "Would you like to learn how to create an email, to search the internet, to create and edit Microsoft Word documents, to do online job searching or to complete online job applications? Increase your digital literacy today.",
        "Would you like to learn how to use email, search the internet, create and edit Microsoft Word documents, look for jobs online, or fill out online job applications?",
      ],
      [
        "Our tech mentors can guide you in learning a variety of computer skills that enable you to better use the library's public computers and to benefit from the library's freely available online resources, including ebooks! Don't worry about not having a computer; iPads will be available for in-library use during the mentoring session.",
        "Tech mentors can show you how to use the library's public computers and free online resources, including ebooks. iPads are available to use in the library during the session.",
      ],
      [
        "About Power Beans Foundation The Power Beans Foundation is a non-profit organization dedicated to making robotics education more accessible. Our mission is to empower every student with the opportunity to learn robotics while cultivating essential skills in teamwork, leadership, and problem-solving. They are a two-time VEX V5RC World Championship Finalist and aim to share their experience and knowledge with the community.",
        "The Power Beans Foundation is a nonprofit that works to make robotics education more accessible and help students build teamwork, leadership, and problem-solving skills. The foundation is a two-time VEX V5RC World Championship finalist and aims to share its robotics experience with the community.",
      ],
      [
        /Pre-registration is now in-person, beginning at (\d{1,2}:\d{2})\s*PM on the day of the event\. The first five teens are guaranteed space\./g,
        "In-person sign-up starts at $1 p.m. on the day of the event. The first five teens are guaranteed a spot.",
      ],
      [
        /All requested prints must take less than (\d+(?:\.\d+)?) hours to print\. All requested prints will need to be picked up at a later date\. Contact information is required for notification of pick-up\./g,
        "Each print must take less than $1 hours. Pick up your prints at a later date. Leave contact information so the library can notify you about pickup.",
      ],
      [
        "It is recommended that you bring your own fabric and thread if fabric is special or color is a factor.",
        "We recommend bringing your own fabric and thread if you need a particular fabric or color.",
      ],
      [
        "Basic Cricut supplies are available, such as construction and cardstock paper. If your project is specialized, such as requiring iron-on, you'll need to bring your own materials.",
        "Basic Cricut supplies include construction paper and cardstock. Bring your own materials for projects that need specialty supplies such as iron-on.",
      ],
      [
        "If you bring your own printout of buttons, it must be printed on standard printer paper.",
        "Print any button designs you bring on standard printer paper.",
      ],
      [
        /^LEGO Club This will give children the opportunity to get creative and build anything they choose with lots of LEGO bricks\. They can either work on their own creations or build as a team\./g,
        "LEGO Club gives children a chance to build whatever they like with LEGO bricks. They can work on their own or build as a team.",
      ],
      ["Recommended for ages 3 to 17 and families/caregivers.", "Recommended for children ages 3 to 17 and their families or caregivers."],
      ["Club LEGO Los niños tendrán la oportunidad", "En el Club LEGO, los niños tendrán la oportunidad"],
      ["Recomendado para edades de 3 a 17 años y familias/cuidadores.", "Recomendado para niños de 3 a 17 años y sus familias o cuidadores."],
      [
        // Drop the second recommendation only when it repeats the same ages and registration advice.
        /(No se requiere inscripción previa\. Este programa es ideal para niños y niñas de (\d+) a (\d+) años, así como para sus familias y cuidadores\. Acompáñanos .+? Gratis\.) No se necesita inscribirse\. Recomendado para edades de \2 a \3 años y familias\/cuidadores\./g,
        "$1",
      ],
      [
        // Consolidate the matching game lists while carrying through the age and signup guidance.
        /Además de juegos de mesa y de cartas, tendremos nuestra Nintendo Switch lista para que los asistentes jueguen Mario Kart, Super Smash Bros\. y Super Mario\. (No se requiere inscripción previa\. Este programa es ideal para niños y niñas de \d+ a \d+ años, así como para sus familias y cuidadores\.) Acompáñanos mientras jugamos a títulos de éxito para Nintendo Switch, como Super Mario Brothers Party, Mario Kart, Super Smash Bros\. y más\. También tenemos juegos de mesa y juegos de cartas para niños, adolescentes y familias\./g,
        "Jugaremos a Mario Kart, Super Smash Bros., Super Mario Party y otros títulos en Nintendo Switch. También habrá juegos de mesa y de cartas. $1",
      ],
      [
        "Free Reading Help for Students in Grades 1–3. Recommended for students in 2nd and 3rd grade.",
        "Free reading help is available for students in grades 1–3. The program is recommended for students in grades 2 and 3.",
      ],
      [
        "Give your child extra support to become a stronger, more confident reader! Reading Partners provides free one-on-one reading tutoring with trained volunteer tutors.",
        "Trained Reading Partners volunteers tutor children one-on-one to build reading skills and confidence.",
      ],
      ["Hỗ trợ đọc MIỄN PHÍ cho học sinh lớp", "Hỗ trợ đọc miễn phí cho học sinh lớp"],
      ["Đăng ký trực tuyến — Hoàn toàn MIỄN PHÍ!", "Đăng ký trực tuyến — hoàn toàn miễn phí!"],
      [
        /Our staff can meet with you, approach your needs without judg(?:e)?ment, and help you find where to go for shelter, food, showers, mental health services, legal help, and more\./g,
        "Staff can meet with you without judgment and help you find shelter, food, showers, mental health services, legal help, and more.",
      ],
      [
        /^(The Social Workers in the Library program offers free advice, [^.]+\. Staff can meet with you [^.]+\.) Free\. No registration required\./g,
        "$1 No registration is required.",
      ],
      [
        "We will try our best to get you connected to any resource we know of that could suit your needs.",
        "We'll do our best to connect you with resources that meet your needs.",
      ],
      ["an individual, 15-20-minute tutoring session", "an individual 15- to 20-minute tutoring session"],
      ["math worksheet(s) provided by Math Buddies volunteers", "math worksheets provided by Math Buddies volunteers"],
      [
        "Math Buddies provides students in grades K-3 with an opportunity to improve their math skills by working one-on-one with a volunteer. " +
          "At Math Buddies, volunteers sit with participating children for an individual 15- to 20-minute tutoring session.",
        "Students in grades K-3 can build math skills with a volunteer. One-on-one tutoring sessions last 15 to 20 minutes.",
      ],
      [
        "Volunteers may help participants complete math homework assignments or math worksheets provided by Math Buddies volunteers.",
        "Volunteers can help students with math homework or work through worksheets from the program.",
      ],
      SJPL_TUTORING_AVAILABILITY_EDIT,
      SJPL_SESSION_ORDER_EDIT,
      ["Do you have the voice for animations, commercials, announcements, podcasts?", "Do you have the voice for animations, commercials, announcements, or podcasts?"],
      [
        "We supply you the character type and short script; you supply our mic with your talent. " +
          "TeenHQ's recording studio wants to hear your best take on the \"The North Pole Employee Orientation\".",
        "We'll give you a character type and a short script to record. " +
          "TeenHQ's recording studio wants to hear your best take on \"The North Pole Employee Orientation.\"",
      ],
      ["the burnt out Top Elf", "the burnt-out Top Elf"],
      ["as he shares job expectations to the latest additions to Santa's team.", "as he explains the job to the newest members of Santa's team."],
      ["High and Middle School students welcome.", "Middle and high school students are welcome."],
      [
        "iPads will be provided however, they are limited, so registration will be required. If slots are available at the start of the program we will accept walk-ins.",
        "The library provides a limited number of iPads, so registration is required. Walk-ins are welcome if space is available when the program starts.",
      ],
      [
        "Participants will understand more about coding, this class is your first leap into the vast and exciting world of programming.",
        "The class introduces participants to the basics of programming.",
      ],
      [
        "connect and find and lend support to other parents in the Rose Garden and Downtown San José area.",
        "meet and support one another in the Rose Garden and downtown San José area.",
      ],
      [
        "About Las Madres Las Madres Neighborhood Playgroups is a volunteer-run, non-profit organization.",
        "Las Madres Neighborhood Playgroups is a volunteer-run nonprofit.",
      ],
      [
        "Las Madres offers parents and their children the opportunity to join playgroups that are organized by the age of the child and by Neighborhood Clubs. We are based in Santa Clara County, California.",
        "Las Madres offers playgroups for parents and children, organized by children's ages and by neighborhood clubs. The organization is based in Santa Clara County, California.",
      ],
      [
        "Este es un programa presencial organizado en la Sucursal de la Biblioteca Latinoamericana. El personal de la biblioteca le guiará. Usted manejará la computadora.",
        "El programa se realiza en la sucursal de la Biblioteca Latinoamericana. El personal le brindará orientación mientras usted usa la computadora.",
      ],
      [
        "Participating in the Reading to Children program is a great way for children to develop their imagination and spark a love for books, reading and learning. " +
          "Children will enjoy one-on-one or small-group interaction with our volunteer. Kids are also welcome to practice reading to our volunteer. Reading to Children will take place in the Children's Area.",
        "The program helps children use their imaginations and develop a love of books, reading, and learning. A volunteer reads to children one-on-one or in small groups. " +
          "Children can also practice reading aloud to the volunteer. The program takes place in the Children's Area.",
      ],
      [
        /^Participating in the Reading to Children program is a great way for children to develop their imagination and spark a love for books, reading and learning\. Children will enjoy one-on-one or small-group interaction with our volunteer(, Janani)?\. They are also welcome to practice reading to our volunteer\./g,
        "The program aims to spark children's imaginations and encourage a love of books and learning. " +
          "Children can listen to stories or practice reading aloud with our volunteer$1. Sessions are one-on-one or in small groups.",
      ],
      [
        "English Language Learner (ELL) Conversation Clubs create a welcoming and respectful environment for adult learners of English to practice their English conversation skills. " +
          "Clubs meet weekly at the library in the Group Study Room with a trained facilitator.",
        "Adults learning English can practice conversation in a welcoming, respectful setting. A trained facilitator leads the weekly meetings in the library's Group Study Room.",
      ],
      [
        /Teens Reach is the youth council for the San Jos[eé] Public Library for ages 13-18, providing a key way for young adults to build their leadership skills by developing and participating in library activities, as well as becoming library advisors and advocates\./g,
        "Teens Reach is the San José Public Library's youth council for ages 13–18. Members build leadership skills by organizing and taking part in library activities and serving as library advisors and advocates.",
      ],
      [
        /Por cita únicamente\. Por favor contactar a Marlene Sanchez por correo, marlene\.sanchez@sjlibrary\.org o tel[eé]fono, 408\.808\.3033 para agendar su cita\./g,
        "Solo con cita. Para agendar una cita, comunícate con Marlene Sanchez por correo electrónico (marlene.sanchez@sjlibrary.org) o por teléfono (408.808.3033).",
      ],
      [
        /Teens Reach is the youth council for the San Jos[eé] Public Library, providing a key way for young adults to build their leadership skills by developing and participating in library activities, as well as becoming library advisors and advocates\. For ages (\d+)[-–](\d+)\./g,
        "Teens Reach is the San José Public Library's youth council for ages $1–$2. Members build leadership skills by developing and taking part in library activities and serving as library advisors and advocates.",
      ],
      [
        /Teens Reach is the youth council for the San Jos[eé] Public Library, providing a key way for young adults to build their leadership skills by developing and participating in library activities, as well as becoming library advisors and advocates\./g,
        "Teens Reach is the San José Public Library's youth council. Members build leadership skills by developing and taking part in library activities and serving as library advisors and advocates.",
      ],
      [
        "This leadership and volunteer service group for teens ages 13-18 meets in person from 4-5 PM in the Community Room.",
        "This leadership and volunteer service group for teens ages 13–18 meets in person from 4 to 5 PM in the Community Room.",
      ],
      [
        "Our monthly meetings include: Snacks; Teen volunteer opportunities; Updates on upcoming library teen programs and new materials; Games and activities.",
        "Monthly meetings include snacks, games, and activities. Members also hear about teen volunteer opportunities, upcoming library programs for teens, and new materials.",
      ],
      [
        "Join our teen service group and earn community service credit, supporting the community by assisting with book displays, presenting children's programs, running book sales and more.",
        "Join our teen service group and earn community service credit by helping with book displays, presenting children's programs, running book sales, and more.",
      ],
      [
        "Learn about teen volunteer opportunities by attending our monthly meetings - every second Friday of each month.",
        "Learn about teen volunteer opportunities at our meetings on the second Friday of each month.",
      ],
      [
        "If you are new to volunteering with San Jose Public Library, please check out Teens Reach: Community Service for more information.",
        "If you're new to volunteering with the San José Public Library, see the Teens Reach: Community Service page.",
      ],
      [
        /This program is for teens, ages (\d+)[-–](\d+), who are new to volunteering for Teens Reach at the Joyce Ellington Branch Library\./g,
        "This program is for teens ages $1–$2 who are new to volunteering with Teens Reach at the Joyce Ellington Branch Library.",
      ],
      [
        /Attend the orientation and stay afterwards, (\d{1,2}:\d{2})[-–](\d{1,2}:\d{2} [AP]M), to attend your first Joyce Ellington Teens Reach Meeting where you'll meet other teen volunteers and start earning volunteer service hours\. Teens Reach Orientation: (\d{1,2}:\d{2})[-–](\d{1,2}:\d{2} [AP]M); Teens Reach Meeting: \1[-–]\2\./g,
        "Orientation runs from $3 to $4. Stay for your first Joyce Ellington Teens Reach meeting from $1 to $2. You'll meet other teen volunteers and start earning volunteer service hours.",
      ],
      [
        /Our in-person (?:meetup|meeting) plans: Teen Volunteer Opportunities; SJPL Teen Programs; Games & Activities; Snacks; Guest Speakers \(occasionally\)\./g,
        "Plans for the in-person meeting include teen volunteer opportunities, library programs for teens, games and activities, snacks, and occasional guest speakers.",
      ],
      [
        "Bring a friend, and learn more about what to expect with volunteering this year. " +
          "If you are new to volunteering with the San Jose Public Library, please visit the Teens Reach: Community Service webpage: " +
          'https://www.sjpl.org/teensreach for more information and make sure to create your online volunteer account (click "Sign Me Up" under Joyce Ellington Branch Library)',
        "Bring a friend and learn what to expect from volunteering this year. " +
          "If you're new to volunteering with the San José Public Library, visit https://www.sjpl.org/teensreach for more information " +
          'and click "Sign Me Up" under Joyce Ellington Branch Library to create your online volunteer account',
      ],
      [
        "to create your online volunteer account and attend a Joyce Ellington Teens Reach Orientation.",
        "to create your online volunteer account. New volunteers also need to attend a Joyce Ellington Teens Reach orientation.",
      ],
      // Use the branch-specific signup labels on the current Teens Reach page.
      // https://www.sjpl.org/teens/teensreach/
      [
        /\b(click(?:ing)?) "Sign Me Up" under (Almaden|Joyce Ellington|Rose Garden|Santa Teresa) Branch(?: Library)?\b/g,
        '$1 "Sign up at $2"',
      ],
      [
        'If you are new to volunteering with the San Jose Public Library, please visit the Teens Reach: Community Service webpage for more information and be sure to create your online volunteer account (click "Sign up at Rose Garden").',
        "If you're new to volunteering with the San José Public Library, see the Teens Reach: Community Service page. " +
          'Click "Sign up at Rose Garden" to create your online volunteer account.',
      ],
      [
        "Rose Garden's Teens Reach group meets monthly on the second Tuesday with socializing and fun at 4:00 pm. " +
          "Our in-person meetup plans for this school year include: Teen Volunteer Opportunities; Election for Advisory Board; " +
          "Community Youth Engagement; Games & Activities; Snacks; Guest Speakers. Bring a friend, and learn more about what to expect with volunteering this year.",
        "Rose Garden's Teens Reach group meets at 4:00 PM on the second Tuesday of each month for activities and time to socialize. " +
          "Plans for in-person meetings this school year include volunteer opportunities for teens, an advisory board election, " +
          "community youth engagement, games and activities, snacks, and guest speakers. Bring a friend and learn what to expect from volunteering this year.",
      ],
      [
        "Infant & Toddler Storytime invites babies and their caregivers to learn together by strengthening their relationship with each other " +
          "through stories, songs, bounces, tickles, rhymes, books, and play.",
        "Babies and their caregivers can learn and bond through stories, songs, bounces, tickles, rhymes, books, and play.",
      ],
      [
        "Tuesdays, 1:30 PM - 3:00 PM: September: 1, 8, 15, 22, 29; October: 6, 13, 20; November: 10, 17; December: 1, 8, 15.",
        "Classes meet on select Tuesdays from 1:30 PM to 3:00 PM, with dates in September (1, 8, 15, 22, 29), " +
          "October (6, 13, 20), November (10, 17), and December (1, 8, 15).",
      ],
      [
        "after school from 3:00 PM to 30 minutes before closing on weekdays from Monday, December 7 through Wednesday, " +
          "December 16, except Tuesday, December 8. December 14-16 the space will open at 1 p.m. Light refreshments provided.",
        "after school. The room will be open from 3:00 PM until 30 minutes before the library closes on weekdays from Monday, " +
          "December 7, through Wednesday, December 16, except Tuesday, December 8. On December 14–16, the room will open at 1 PM. " +
          "Light refreshments will be provided.",
      ],
      ["children aged 2 to 5 years old", "children ages 2 to 5"],
      [
        "Sessions take place on the 1st and 3rd (& 5th, if applicable) Tuesdays.",
        "The club meets on the 1st and 3rd Tuesdays of each month and on the 5th Tuesday when there is one.",
      ],
      [
        "Attendees will learn to: Write fiction that reads like reality; Create characters that leave readers breathless; Identify plot points that serve multiple genres.",
        "Attendees will learn to make their fiction feel real, create characters that hold readers' attention, and identify plot points that work across genres.",
      ],
      ["Please register for each session of this workshop you are looking to attend.", "Register for each session you plan to attend."],
      [
        "Register for each session you plan to attend. Free. Registration is required.",
        "Sessions are free, and registration is required for each one.",
      ],
      [
        "Children and teens ages 5-18 are invited to join us as we practice fine motor skills while we create fun diamond art stickers.",
        "Children and teens ages 5 to 18 can practice fine motor skills by making diamond art stickers.",
      ],
      [
        "Stick 'em to your laptop, smartphone, binder or notebook... or gift them to a friend or loved one this holiday season!",
        "Put them on a laptop, smartphone, binder, or notebook. You can also give them to a friend or loved one this holiday season.",
      ],
      [
        "A parent or guardian must be present to assist children between 5-9 years old throughout the duration of the program.",
        "A parent or guardian must stay and help children ages 5 to 9 throughout the program.",
      ],
      ["Do you enjoy working with yarn, knitting or crochet?", "Do you enjoy knitting, crocheting, or other yarn crafts?"],
      ["All hand needle crafts welcome.", "All hand needlecrafts are welcome."],
      [
        "Do you enjoy knitting, crocheting, or other yarn crafts? Want to see what others are working on, refine your skills, " +
          "or talk about all things yarn, knitting and crochet? All hand needlecrafts are welcome. No training or supplies are provided, " +
          "but if you need advice, there are many experienced knitters who are happy to lend a hand. Grab your project and join us weekly " +
          "in the Willow Glen Library Community Room.",
        "Bring your knitting, crochet, or other hand needlework to the weekly gathering in the Willow Glen Library Community Room. " +
          "Share projects and tips with other crafters. Experienced knitters can offer advice, but no training or supplies are provided.",
      ],
      [
        /^Chinese Orchestra This is an open rehearsal featuring the Chinese erhu \(the erhu is a traditional two-stringed bowed musical instrument often referred to as the "Chinese violin"\)\. The public is invited to observe the preparation process for an upcoming performance and participate in a Q&A session\./g,
        "The open rehearsal features the erhu, a traditional Chinese two-stringed bowed instrument often called the Chinese violin. The public can watch the group prepare for an upcoming performance and take part in a Q&A.",
      ],
      [
        // The event heading supplies the rehearsal date. The scraped suffix includes an unlabeled date and e-book links.
        / \(50\+\)(?: 6\/29\/2027)? Harmony Chinese Chamber Orchestra Stanley Wong, Ming Tsai and Joyce Lin, \(Overdrive\)\. Overdirve:,$/g,
        " Stanley Wong, Ming Tsai, and Joyce Lin of the Harmony Chinese Chamber Orchestra lead the 50+ series.",
      ],
      ["freshen up on your skills", "brush up on your skills"],
      [
        "You'll learn while playing the game: How to set up the game tiles and understand them; The flow of the game; How to make sets during the game; How to win it.",
        "As you play, you'll learn how to set up and identify the tiles, follow the flow of play, make sets, and win the game.",
      ],
      [
        /Meet with a peer navigator who can help you find resources, sign up for services, connect with your support team, and take steps toward stable housing\. (Navigators are available on a first-come, first-served basis\. Assistance is available in Spanish, Vietnamese, and Chinese\.) United Effort Organization peer support team\.?$/g,
        "Meet with a peer navigator from The United Effort Organization who can help you find resources, sign up for services, connect with your support team, and take steps toward stable housing. $1",
      ],
      ["Join us STEM activities during the Thanksgiving School Break.", "Join us for STEM activities during Thanksgiving break."],
      ["All participants need to sign-in.", "All participants must sign in."],
      [
        /^One on One Tech Mentor Would you like to find out more about computers\? Learn at your own pace! Free\. Offered in person, in English or (Tiếng Việt|Spanish)\. (?:Giáo Viên Máy Tính|Mentor Tecnológico) /g,
        "Get one-on-one computer help at your own pace. Sessions are free and offered in person in English or $1. ",
      ],
      [
        /^One on One Tech Mentor Would you like to find out more about computers\? Learn at your own pace! Free\. Offered in person, in English or Chinese\./g,
        "Get one-on-one computer help at your own pace. Sessions are free and offered in person in English or Chinese.",
      ],
      [
        "You are welcome to bring your own device, such as a laptop, phone or tablet, or you can use one of our computers.",
        "Bring your own laptop, phone, or tablet, or use one of the library's computers.",
      ],
      [/Offered in English and Tiếng Việt\. No registration required$/g, "Offered in English and Tiếng Việt. No registration required."],
      [
        "Tips de seguridad y buenas prácticas. Suscripción al boletín electrónico: Obtenga",
        "También aprenderás buenas prácticas y recibirás consejos de seguridad. Suscripción al boletín electrónico: Obtén",
      ],
      [
        "sobre recursos comerciales y profesionales en SJPL. Suscríbase hoy a nuestro boletín electrónico mensual",
        "sobre recursos comerciales y profesionales en SJPL. Suscríbete hoy a nuestro boletín electrónico mensual",
      ],
      [
        "For 30 minutes following Storytime, special age-appropriate toys will be available for children and caregivers to continue the fun together: Storytime: 11:30 a.m. to noon; Stay & Play: noon to 12:30 p.m.",
        "For 30 minutes after storytime, children and caregivers can keep playing with age-appropriate toys. Storytime runs from 11:30 a.m. to noon. Stay & Play runs from noon to 12:30 p.m.",
      ],
      [
        /Tiempo de cuentos: 11:30 a\.m\. - 12:00 p\.m\.;? Stay & Play: 12:00 p\.m\. - 12:30 p\.m\./g,
        "Tiempo de cuentos: de 11:30 a.m. a 12:00 p.m. Stay & Play: de 12:00 p.m. a 12:30 p.m.",
      ],
      ["ha sido diseñado en alineación con los Estándares de Calidad", "se diseñó de acuerdo con los Estándares de Calidad"],
      [
        /Reúnase personalmente con un miembro del personal de la biblioteca \(uno a uno\) para aprender cómo: Crear o actualizar su currículum; Navegar por sitios web de solicitudes de empleo; Completar formularios de solicitud de empleo; Aprender técnicas de entrevista; Obtener ayuda para registrarse en Serv ?Safe \(tarjeta para manipuladores de alimentos\); /g,
        "Reúnase en persona con un miembro del personal de la biblioteca para recibir ayuda individual. Puede crear o actualizar su currículum, usar sitios web de solicitudes de empleo, completar solicitudes y practicar técnicas de entrevista. También puede recibir ayuda para registrarse en ServSafe (tarjeta para manipuladores de alimentos). ",
      ],
      [
        "*Desafortunadamente, no podemos ayudar con ninguna información personal/sensible (por ejemplo, número de seguro social, información bancaria, formularios de impuestos, etc.).",
        "No podemos ayudarle con información personal o sensible, como números de Seguro Social, datos bancarios o formularios de impuestos.",
      ],
      ["develop and increase English language and vocabulary skills. Participants will be practicing", "develop their English skills and build their vocabulary. Participants will practice"],
      [
        "The Santa Teresa Branch Library presents an in-person adult English Language Learner (ELL) Conversation Club. " +
          "This is a welcoming and respectful environment for adult learners who want to develop their English skills and build their vocabulary. Participants will practice a variety of literacy activities.",
        "Adults learning English can practice conversation, build vocabulary, and take part in literacy activities in a welcoming, respectful setting. The club meets in person at Santa Teresa Branch Library.",
      ],
      [
        "¿Estás cansado de no poder hacer cosas tecnológicas por ti mismo? ¿Cansado de esperar a que los miembros de tu familia te ayuden o hagan las cosas por ti? ¡Ahora puedes aprender a hacer todo eso por ti mismo!",
        "¿Quieres aprender a usar la tecnología por tu cuenta?",
      ],
      [
        "This workshop will include how to highlight your accomplishments and transferable skills in your resume, and what to include and what not to include in your cover letter.",
        "Learn how to highlight your accomplishments and transferable skills on your resume and decide what belongs in your cover letter.",
      ],
      [
        /Baby *\/ *Toddler Storytime invites children and their caregivers/g,
        "Baby and Toddler Storytime invites children and their caregivers",
      ],
      [
        "This program runs concurrently with our Baby & Toddler Storytime and offers young ones a quieter/low-energy alternative.",
        "This program runs at the same time as Baby & Toddler Storytime and offers children a quieter, lower-energy option.",
      ],
      [
        "Join us for an interview workshop focusing on interview strategies specifically in closing statements with an emphasis on what to do and what to avoid.",
        "Join us for a workshop on what to do and what to avoid in a job interview's closing statement.",
      ],
      [
        "Sometimes we are having a great interview and yet fall short at the end. Based on the principle of recency--how the last thing you say is what your interviewers may remember the most--we provide strategies to help you make that lasting positive impression.",
        "Interviewers may remember your last words best. Learn how to leave a lasting positive impression.",
      ],
      [
        "This programs is followed immediately by: Navigating difficult conversations at work In partnership with SJSU Department of Communication Studies Free.",
        "Navigating Difficult Conversations at Work follows immediately. Presented in partnership with the SJSU Department of Communication Studies. Free.",
      ],
      [
        "We can help learn strategies to communicate calmly and respectfully during challenging conversations such as giving and receiving feedback at work and managing disagreements. We will focus on empathic listening and dialogue, and providing constructive feedback.",
        "Learn to communicate calmly and respectfully when giving or receiving feedback and managing disagreements at work. We'll focus on empathic listening, dialogue, and constructive feedback.",
      ],
      [
        "This program is immediately preceded by Seal the Deal: Closing statements in job interviews. In partnership with SJSU Department of Communication Studies Free.",
        "Seal the Deal: Closing Statements in Job Interviews takes place immediately before this workshop. Presented in partnership with the SJSU Department of Communication Studies. Free.",
      ],
      [
        /^Wanna seal the deal\? Join us for a workshop on what to do and what to avoid in a job interview's closing statement\./g,
        "This workshop covers what to say and what to avoid in your closing statement at a job interview.",
      ],
      [
        /^Have you ever experienced the challenge of managing a difficult conversation at work\? Learn to communicate/g,
        "Learn to communicate",
      ],
      [
        "Would you like to connect with other members in your community? Join us in-person. We will provide a welcoming and respectful gathering space for members of the community to talk, and build positive community member relationships.",
        "Join us in person for a welcoming, respectful gathering where neighbors can talk and get to know one another.",
      ],
      [
        "Two leaders will guide the group in weekly topics. Basic understanding of English required. The purpose of this group is to practice speaking and to increase a learner's facility and comfort in speaking.",
        "Two group leaders guide discussions on weekly topics. A basic understanding of English is required. The group helps learners practice speaking and feel more comfortable using English.",
      ],
      [
        "Parents & caregivers: bring your little ones ages 5 and younger to a playdate at the Library! Kids will discover new toys and activities while adults will have a chance to chat and get acquainted while sipping tea.",
        "Parents and caregivers can bring kids ages 5 and younger to a library playdate. Kids can try new toys and activities while adults sip tea and get to know one another.",
      ],
      [
        "Spanish Language Learners are welcome to join and practice conversational skills.",
        "Spanish language learners are welcome to practice conversation.",
      ],
      [
        "Need help with 3D printing or looking for guided, hands-on experience? This session is ideal for beginners seeking practical experience, guided support, and confidence in using 3D printing technology. This is also a good opportunity for those who attended our 3D Design & Printing workshop and are ready for hands-on practice. Participants will have the opportunity to print a simple model under supervision.",
        "Need help with 3D printing or want hands-on practice? This guided session helps beginners build confidence using a 3D printer. It's also a chance to practice if you've taken the library's 3D Design & Printing workshop. You can print a simple model under supervision.",
      ],
      [
        "Final approval of printability will be determined by the program lead. SJPL reserves the right to refuse any print request. One appointment per month per person.",
        "The program lead decides whether a design can be printed. SJPL reserves the right to refuse any print request. Each person is limited to one appointment per month.",
      ],
      [
        /^Storytime is designed to accommodate a mix of ages and invites the entire family to participate in early literacy activities such as stories, songs, rhymes, fingerplays, and movement activities\. Storytime is a fun and interactive experience for the whole family that promotes the joys of reading and learning for all ages\. This program is geared for children of all ages and their parents\/caregivers!/g,
        "Children of all ages and their families or caregivers can build early literacy skills through stories, songs, rhymes, fingerplays, and movement.",
      ],
      [
        /^Storytime is designed to accommodate a mix of ages and invites the entire family to participate in early literacy activities such as stories, songs, rhymes, fingerplays, and movement activities\. Storytime is a fun and interactive experience for the whole family that promotes the joys of reading and learning for all ages\./g,
        "Children of all ages and their families can build early literacy skills through stories, songs, rhymes, fingerplays, and movement.",
      ],
      [
        "This program promotes the joys of reading and learning for children of all ages and their parents/caregivers!",
        "Children of all ages and their parents or caregivers can enjoy reading and learning together.",
      ],
      [
        "This program is geared for children of all ages and their parents/caregivers.",
        "The program welcomes children of all ages and their parents or caregivers.",
      ],
      [
        "Children of all ages and their families can build early literacy skills through stories, songs, rhymes, fingerplays, and movement. The program welcomes children of all ages and their parents or caregivers.",
        "Children of all ages and their families or caregivers can build early literacy skills through stories, songs, rhymes, fingerplays, and movement.",
      ],
      [
        "Join us for a fun and interactive experience for the whole family that promotes the joys of learning for all ages. Music & Movement is designed to accommodate a mix of ages and invites the entire family to participate in early literacy activities through songs, rhymes, finger plays, and movement activities. The program welcomes children of all ages and their parents or caregivers.",
        "Children of all ages and their families or caregivers can build early literacy skills through songs, rhymes, fingerplays, and movement.",
      ],
      [
        "Do you need to brush up on your computer skills? Whether you need assistance putting together a Word document, Excel spreadsheet, or PowerPoint presentation, submitting an online job application or other government document, or learning a new online tool, our experienced and dedicated tech tutors can help!",
        "Tech tutors can help you create a Word document, Excel spreadsheet, or PowerPoint presentation. They can also help you submit an online job application or a government document, or learn to use a new online tool.",
      ],
      ["submitting an online job application or other government document", "submitting an online job application or a government document"],
      [
        "Do you need to brush up on your computer skills? Whether you need assistance putting together a Word document, " +
          "Excel spreadsheet, or PowerPoint presentation, submitting an online job application or a government document, or " +
          "learning a new online tool, our experienced and dedicated tech tutor can help!",
        "A tech tutor can help you create a Word document, Excel spreadsheet, or PowerPoint presentation. You can also get " +
          "help submitting online job applications or government documents, or learning to use a new online tool.",
      ],
      [
        /\bRegister by calling the Rose Garden Branch Library at (\d{3}-\d{3}-\d{4}) or in person during the library's open hours\./g,
        "To make an appointment, call the Rose Garden Branch Library at $1 or visit during library hours.",
      ],
      [
        /Sessions are (\d+) minutes and appointments are highly encouraged, though drop-ins can be taken on a first-come, first-served basis if times are available\./g,
        "Sessions last $1 minutes. Appointments are strongly encouraged. Drop-ins are welcome on a first-come, first-served basis when slots are available.",
      ],
      [
        "Una voluntaria de la biblioteca te brindará apoyo para: Abrir una cuenta de correo electrónico; Conectarte a un punto de acceso o a una red Wi-Fi; Usar Chromebooks o computadoras; Usar Zoom; Completar formularios en línea y solicitudes de empleo.",
        "Una voluntaria de la biblioteca puede ayudarte a abrir una cuenta de correo electrónico, conectarte a un punto de acceso o a una red Wi-Fi, usar Chromebooks o computadoras, usar Zoom y completar formularios en línea y solicitudes de empleo.",
      ],
      ["For children 2nd grade and up.", "For children in 2nd grade and up."],
      [
        /Current Weekly Schedule: Wednesdays at (\d{1,2}(?::\d{2})? PM) \(in the Internet Cafe\); Thursdays at (\d{1,2}(?::\d{2})? AM) - assistance available in English or Mandarin Chinese \(in the Group Study Room\); Saturdays at (\d{1,2}(?::\d{2})? AM) \(in the Group Study Room\)\./g,
        "Wednesday sessions meet at $1 in the Internet Cafe. Thursday sessions meet at $2 in the Group Study Room, with help in English or Mandarin Chinese. Saturday sessions meet at $3 in the Group Study Room.",
      ],
      [
        "Coloring sheets and pencils are provided every first Thursday of the month in Group Study Room B. Relax and explore your creativity with this great activity!",
        "The library provides coloring sheets and pencils in Group Study Room B on the first Thursday of each month.",
      ],
      [
        /^Coloring sheets and pencils are provided every Monday afternoon from (\d{1,2}:\d{2}(?: [AP]M)? to \d{1,2}:\d{2} [AP]M) in the lobby of Bascom Library\. Relax and explore your creativity with this great activity! All ages are welcome\. No registration required\./g,
        "Color in the Bascom Library lobby on Mondays from $1. The library provides coloring sheets and pencils. All ages are welcome, and no registration is required.",
      ],
      [
        "How To Attend: Participants are encouraged to pre-register; however, drop-ins are also considered.",
        "Advance registration is encouraged. Drop-ins are also considered.",
      ],
      [
        "Come meet Santa and tell him your holiday wish, while picking up your Winter Reading books.",
        "Meet Santa, tell him your holiday wish, and pick up your Winter Reading books.",
      ],
      ["learn about Hannukah and dreidels", "learn about Hanukkah and dreidels"],
      [
        "Join us at the Rose Garden Branch Library to kick off the Winter Reading Program!",
        "Kick off the Winter Reading Program at the Rose Garden Branch Library.",
      ],
      [
        "This program is generously sponsored by the Friends of the Rose Garden Branch Library. #sjplsantavisit",
        "The Friends of the Rose Garden Branch Library sponsor this program.",
      ],
      [
        "Get started with Swift, the language used to create apps and programs for iOS and macOS. " +
          "The program is self-paced and will introduce the language and get participants started with the Swift Playgrounds app. " +
          "The library provides a limited number of iPads, so registration is required. Walk-ins are welcome if space is available when the program starts. " +
          "Who Can Join: Perfect for 5-10-year-olds who can read and follow written instructions! " +
          "The class introduces participants to the basics of programming. Free. Registration is required.",
        "Learn the basics of Swift, the programming language used to create apps and programs for iOS and macOS. " +
          "Work at your own pace in the Swift Playground app. The class is designed for children ages 5–10 who can read and follow written instructions. " +
          "Free. The library provides a limited number of iPads. Advance registration is required to reserve a spot. Walk-ins are welcome at the start of class if space is available.",
      ],
      [
        /After Storytime concludes, families are invited to Stay & Play[.!]/g,
        "After storytime, families are invited to Stay & Play.",
      ],
      [
        "For 30 minutes after storytime, special, age-appropriate toys will be available to keep the fun going.",
        "Age-appropriate toys are available for 30 minutes after storytime.",
      ],
      [
        "Need help with something else tech-related? See our One-On-One Tech Help program!",
        "For other technology questions, see our One-on-One Tech Help program.",
      ],
      [
        "Adult supervision is required. Free: No registration required.",
        "Adult supervision is required. Free. No registration required.",
      ],
      [
        "Join us for the Q&A hour, where you can ask questions about basic computer skills (operating systems, working with files, email, document types and formats, apps, navigating the Internet, etc.) that will be useful in your job, studies, and personal life. " +
          "You will learn about the SJPL e-resources you can access and take free classes with your library card.",
        "Join us for a Q&A on basic computer skills for work, school, and everyday life, including operating systems, files, email, document types and formats, apps, and browsing the web. " +
          "Learn about the online resources and free classes available with your San José Public Library card.",
      ],
      [
        "Our Tech Mentor will do their best to assist you with accessing Wi-Fi; using email; searching the web; understanding your e-reader device; and using our library's e-resources.",
        "The Tech Mentor can help you connect to Wi-Fi, use email, search the web, get familiar with your e-reader, and use the library's online resources.",
      ],
      [
        "Reading Buddies provides students in grades K-3 with an opportunity to improve their reading skills by working one-on-one with a volunteer. " +
          "Reading Buddies creates a positive reading experience for beginning and developing readers and helps children build confidence as readers. " +
          "Our volunteers will listen to children read and provide support in phonics, sight words, and comprehension.",
        "Reading Buddies helps beginning and developing readers in grades K–3 improve their skills and build confidence. " +
          "Volunteers work one-on-one with students, listening as they read and helping with phonics, sight words, and comprehension.",
      ],
      [
        "Call us at: (408) 808-3060. Email Rebecca Quan at: Rebecca.quan@sjlibrary.org.",
        "Call (408) 808-3060 or email Rebecca Quan at Rebecca.quan@sjlibrary.org.",
      ],
      [
        "Are you or your loved ones struggling with using a smartphone, downloading apps, or making video calls to see the family?",
        "Do you or your loved ones need help using a smartphone, downloading apps, or making video calls with family?",
      ],
      [
        "Come join our Free One-on-One Tech Mentor Support sessions. We can help you with: Basic help for smartphones, tablets, and computers; " +
          "Downloading and using everyday apps; Making video calls (Zoom, FaceTime, Google Meet) to stay connected; " +
          "Exploring AI tools and addressing your questions or concerns about AI; Navigating our library website and wonderful digital resources.",
        "Join our free one-on-one tech help sessions for basic smartphone, tablet, and computer questions. " +
          "Learn to download and use everyday apps, make video calls with Zoom, FaceTime, or Google Meet, and use the library's website and digital resources. " +
          "You can also explore AI tools and discuss your questions or concerns about AI.",
      ],
      [
        "In the event the first Friday is a holiday, the program will run on the first Friday of the month the branch is open. " +
          "Tea and a biscuit will be served. All are welcome to BYOC (Bring Your Own Cup). We'll have paper cups available also. Refreshments are subject to limitation.",
        "If the first Friday falls on a holiday, the program meets on the first Friday that month when the branch is open. " +
          "Tea and a biscuit will be served. All are welcome to BYOC (Bring Your Own Cup). We'll have paper cups available also. Refreshments are limited.",
      ],
      [
        "Join us for an in-person adult English Language Learner (ELL) Conversation Club. Are you looking for a place to practice " +
        "your English conversation skills in a fun, welcoming and safe environment? Our English Language Learners (ELL) " +
        "Conversation Club gives adults a respectful setting to practice everyday English conversation.",
        "The English Language Learner (ELL) Conversation Club gives adults a welcoming, respectful place to practice everyday " +
        "English in person.",
      ],
      [
        "They can assist you with basic tech issues, such as setting up an email account, composing & sending emails, using email " +
        "attachments; web searches and basic data entry; learning the basics of Microsoft Word and Excel and web-based " +
        "productivity software such as Google Docs; using the library's pay-for-print and photocopy machines; using social " +
        "networking services like Facebook; downloading apps on your phone or tablet; and much more!",
        "They can help you set up an email account, compose and send emails, use attachments, search the web, and do basic data " +
        "entry. You can also learn the basics of Microsoft Word, Excel, and web-based tools such as Google Docs. Ask for help " +
        "using the library's pay-for-print and photocopy machines, navigating social networks such as Facebook, or downloading " +
        "apps to your phone or tablet.",
      ],
      [
        "All are welcome to join us for yoga and meditation, filled with fun and fitness. Learn basic Yoga routines, develop " +
        "flexibility, relaxation and better health.",
        "Everyone is welcome to try yoga and meditation. Learn basic yoga routines to build flexibility, practice relaxation, and " +
        "improve your health.",
      ],
      [
        "Sessions are taught by certified instructors and are structured to last 75-90 minutes, including: Meet & greet; set up; " +
        "sign waiver; 35 min Yoga & Pranayama (i.e. hatha or arkaya yoga); Posture change break; 25 min Relaxation & Heartfulness " +
        "Meditation (experience, hands-on).",
        "Certified instructors lead sessions that last 75 to 90 minutes. Each session includes a welcome, setup, and waiver " +
        "signing, followed by 35 minutes of yoga and pranayama (such as hatha or arkaya yoga), a break to change positions, and " +
        "25 minutes of relaxation and hands-on Heartfulness meditation.",
      ],
      [
        /The program structure is (\d+) minutes as described below: (\d+) min: Meet & greet; (\d+) min: Yoga and Pranayama \(different styles like hatha or arkaya yoga\); (\d+) min: posture change break; (\d+) min: Heartfulness Relaxation & Meditation \(experience, hands-on\)\. This program is geared to enrich the lives of adults and seniors\./g,
        "The program lasts $1 minutes and is designed for adults and seniors. It includes $2 minutes for introductions, $3 " +
        "minutes of yoga and pranayama (such as hatha or arkaya yoga), $4 minutes to change positions, and $5 minutes of hands-on " +
        "Heartfulness relaxation and meditation.",
      ],
      [
        /Drop in the first Saturday of the month to volunteer away your library fines at a rate of (\$\d+(?:\.\d{1,2})?) per hour while helping the library maintain a clean and welcoming environment\./g,
        "Drop in on the first Saturday of the month to work off your library fines at $1 per hour while helping keep the library " +
        "clean and welcoming.",
      ],
      [
        "Details and Requirements: • Must be able to commit to the full session. • Anyone under the age of 15 must volunteer " +
        "alongside a parent/guardian. • No experience or special skills necessary.",
        "Volunteers must be able to stay for the full session. Anyone under 15 must volunteer with a parent or guardian. No " +
        "experience or special skills are necessary.",
      ],
      [
        "For children interested in crochet, the recommended age is 10 years old and older. Children who are 10 years old and " +
        "younger must be accompanied by parents.",
        "The program is recommended for children ages 10 and up. Children age 10 or younger must be accompanied by their parents.",
      ],
      [
        "Crochet Together with the Mt. Pleasant Neighborhood Library! Crochet Together is a volunteer-run event teaching participants how to crochet.",
        "Learn to crochet with volunteers at the Mt. Pleasant Neighborhood Library.",
      ],
      [
        "What We Do: Intro to computer basics; Account or device setup; Intro to Microsoft Office; Job search & resume help; " +
        "Navigating/organizing email; And more.",
        "The tech mentor can help with computer basics, account or device setup, getting started with Microsoft Office, job " +
        "searches and resumes, navigating and organizing email, and more.",
      ],
      [
        "This Toy Drive will take place in the in the Community Room.",
        "The toy drive takes place in the Community Room.",
      ],
      [
        "Students will explore how parachutes slow falling objects by creating air resistance and drag. They will build and test an initial parachute, then receive a new challenge, doubling the payload weight and redesigning their parachute to improve its performance. Learning Goals: By the end, students should be able to: Explain that gravity pulls objects downward. Explain that air resistance pushes against a falling object. Identify how parachute design affects how quickly something falls. Describe the engineering cycle: design → test → identify a problem → redesign → test again. Registration required: if you register, please arrive on time.",
        "Students will explore how parachutes use air resistance, or drag, to slow falling objects. They'll build and test a parachute, then redesign it to perform better with twice the payload weight. By the end, students should be able to explain how gravity pulls objects downward and how air resistance pushes against falling objects. They'll also identify how parachute design affects how quickly an object falls and describe the engineering cycle from design and testing through identifying a problem, redesigning, and testing again. Registration is required. Please arrive on time.",
      ],
      ["Registration required: if you register, please arrive on time.", "Registration is required. Please arrive on time."],
      [
        "Do you want to build your English-language skills and your confidence? English Language Learners (ELL) can " +
          "increase their English skills with our tutor in a welcoming and respectful environment for adult learners.",
        "Adult English language learners can build their skills and confidence with a tutor in a welcoming, " +
          "respectful setting.",
      ],
      [
        "Topics may include learning new vocabulary, practicing pronunciation, and basic grammar. Suggested for " +
          "English language learners with little to no experience.",
        "Topics may include vocabulary, pronunciation, and basic grammar. The class is recommended for English " +
          "language learners with little or no experience.",
      ],
      [
        /Free\. Registration Required\. Please call (\(\d{3}\) \d{3}-\d{4}) to set up a free one-on-one counseling appointment\./g,
        "Counseling is free, and registration is required. Call $1 to schedule a one-on-one appointment.",
      ],
      [
        /Free\. Registration Required\. Please call (\(\d{3}\) \d{3}-\d{4}) Monday[-–]Friday between (\d{1,2}(?::\d{2})? [AP]M) and (\d{1,2}(?::\d{2})? [AP]M) to set up a free one-on-one counseling appointment\./g,
        "Counseling is free, and registration is required. To schedule a one-on-one appointment, call $1 Monday through Friday between $2 and $3.",
      ],
      [
        "HICAP Counselors answer questions about: Original Medicare (Part A & B); Medicare Advantage Plans (Part C); " +
          "Prescription Drug Coverage (Part D); Supplemental Insurance (Medigap); Limited Income Programs for Medicare; " +
          "Medicare and Medi-Cal Options; Tips for Avoiding Medicare Fraud.",
        "HICAP counselors answer questions about Original Medicare (Parts A and B), Medicare Advantage plans (Part C), " +
          "prescription drug coverage (Part D), supplemental insurance (Medigap), Medicare programs for people with limited incomes, " +
          "Medicare and Medi-Cal options, and how to avoid Medicare fraud.",
      ],
      [
        "HICAP Counselors do not sell or endorse and are not affiliated with any insurance companies.",
        "HICAP counselors do not sell insurance, endorse insurance companies, or have ties to insurers.",
      ],
      [
        "In celebration of National STEM/STEAM Day celebrated on November 8, we welcome you to join us to explore " +
          "Hour of AI.",
        "Explore Hour of AI in recognition of National STEM/STEAM Day, which is celebrated on November 8.",
      ],
      [
        "Devices (iPads) will be provided for use during the program to those with tickets for the program. No " +
          "teaching/coaching will be done. For youth ages 6 to 18. How to Participate Tickets are required to borrow a " +
          "device for program.",
        "This self-guided program is for youth ages 6 to 18. There is no teaching or coaching. You need a ticket to " +
          "borrow an iPad.",
      ],
      [
        "You can get a ticket at the Info Desk up to 60 minutes before the program begins. While supplies last. " +
          "You're welcome to bring your own device without a ticket and join us.",
        "You can get a ticket at the Info Desk up to 60 minutes before the program begins, while supplies last. You " +
          "can also bring your own device and participate without a ticket.",
      ],
      [
        "We'll supply you the ingredients and set you free to concoct the perfect blend for your tastebuds, whether " +
          "it be chocolate peppermint, chocolate cherry, chocolate banana or vanilla. It's up to you. Supplies are " +
          "limited. First-come, first-served. High School and Middle School students welcome.",
        "We'll provide ingredients for you to make your own blend, whether you choose chocolate peppermint, chocolate " +
          "cherry, chocolate banana, or vanilla. Supplies are limited and available on a first-come, first-served " +
          "basis. Middle and high school students are welcome.",
      ],
      [
        "This event will be limited to the first five participants only. Details and Requirements: Must arrive by " +
          "4:45 p.m. to sign in at the Information Desk; Must sign a waiver form provided (parents must sign for those " +
          "under the age of 18); Must be able to commit to the full session (5:00 p.m. to 6:00 p.m.); No experience or " +
          "special skills necessary; Training and supplies will be provided.",
        "The event is limited to the first five participants. Arrive by 4:45 p.m. to sign in at the Information Desk " +
          "and sign the provided waiver. A parent must sign for anyone under 18. Volunteers must stay for the full " +
          "session, from 5:00 p.m. to 6:00 p.m. No experience or special skills are needed. Training and supplies are " +
          "provided.",
      ],
      [
        "Caregivers get a chance to connect. Join us for winter playdates at the library! These events offer a " +
          "fantastic opportunity for little ones and their caregivers to come together for fun-filled moments. Don't " +
          "miss out on this chance to celebrate the joys of autumn while connecting with other families in the " +
          "community. It's a wonderful way to learn through play and create lasting memories together!",
        "Caregivers can get to know one another at these winter playdates.",
      ],
      [
        "Dec 2nd: Cars Dec 9th: Superhero Obstacle Course (ages 3-8) Dec 16th: LEGO Duplo Blocks Dec 23rd: Cars Dec " +
          "30th: LEGO Duplo Blocks Recommended for children ages 2–6.",
        "Play with cars on December 2. On December 9, the superhero obstacle course is for ages 3–8. Play with LEGO " +
          "DUPLO blocks on December 16, cars on December 23, and LEGO DUPLO blocks again on December 30. Playdates are " +
          "recommended for children ages 2–6.",
      ],
      [
        "Bringing your sewing machine is encouraged so you can get assistance with your own machine. We have two " +
          "sewing machines available for participants, first-come, first-served. Ages 18+. Free. No registration is " +
          "required. Limited seating to 15 participants.",
        "You're encouraged to bring your sewing machine so you can get help with it. The library also has two " +
          "machines available on a first-come, first-served basis. Ages 18+. Free. No registration is required. Space " +
          "is limited to 15 participants.",
      ],
      [
        "Brief Bio of Ajili Hodari Attended Michigan State University as a scholar athlete where he received his B.A. " +
          "and M.A. degrees in Advertising.",
        "Ajili Hodari attended Michigan State University as a scholar-athlete and earned B.A. and M.A. degrees in " +
          "advertising.",
      ],
      [
        "After a career in the printing and publishing industry in the San Francisco Bay area, he received his law " +
          "degree",
        "After a career in printing and publishing in the San Francisco Bay Area, he received his law degree",
      ],
      [
        "In 2006 he relocated to Seattle, WA where he managed his own firm, Hodari Law Office.",
        "In 2006, he moved to Seattle, WA, where he managed his own firm, Hodari Law Office.",
      ],
      [
        "Generously sponsored by the Friends of the Cambrian Branch Library. Join us at Cambrian Branch Library for some adult-only craft time.",
        "The Friends of the Cambrian Branch Library sponsor this program. Join us at the branch for an adults-only craft session.",
      ],
      [
        "Get creative and enjoy a relaxing afternoon of creative! Join us to make your own festive felt ornaments.",
        "Spend a relaxing afternoon making your own festive felt ornaments.",
      ],
      [
        "Cuentos en familia está diseñado para una variedad de edades e invita a toda la familia",
        "La hora del cuento en familia está pensada para distintas edades e invita a toda la familia",
      ],
      ["Then we'll a kinara that lights up!", "Then we'll make a kinara that lights up!"],
      SJPL_HAPPY_BIRDS_TICKET_EDIT,
      [
        "Volunteers are needed to help with: Tables and Chairs Cleaning – Wipe down crucial furniture used for library events; " +
          "Book Cover Cleaning – Use disinfecting wipes to reinvigorate dingy books; Material Inspection – Check books for torn pages, pen marks, etc. " +
          "Details and Requirements: Must be able to commit to the full session; Anyone under the age of 15 must volunteer alongside a parent/guardian; No experience or special skills necessary.",
        "Volunteers wipe down the tables and chairs used for library events, clean book covers with disinfecting wipes, and check books for torn pages, pen marks, and similar damage. " +
          "Volunteers must commit to the full session. Anyone under the age of 15 must volunteer alongside a parent or guardian. No experience or special skills are needed.",
      ],
      [
        "No experience necessary; participants do not have to participate in all sessions.",
        "No experience is necessary. You can attend individual sessions.",
      ],
      [
        "Appropriate for ages 8+ - younger children will need to be accompanied by an adult to assist them with " +
        "their design. One dedicated helper needed per child under 8. Space is limited - tickets will be " +
        "available at the desk 30 minutes before the program begins. One ticket per participant; " +
        "helpers/spectators do not need a ticket. Each person participating must be present in order to receive " +
        "their ticket. There are two sessions, one at 3:30 and one at 4:45 pm, to help with crowding. These " +
        "sessions are identical.",
        "The library recommends this program for ages 8 and up. Children under 8 must each come with an adult to help with their design. " +
        "Space is limited. The library hands out tickets at the desk 30 minutes before the program begins. " +
        "Each participant must be present to get a ticket. Helpers and spectators do not need tickets. " +
        "The two identical sessions start at 3:30 and 4:45 p.m. to reduce crowding.",
      ],
      [
        "They will also understand the real-world impacts that AI-generated misinformation can have, and learn ways to " +
        "mitigate its impacts In addition to AI-generated misinformation,",
        "They will also learn about the real-world effects of AI-generated misinformation and how to reduce them. In " +
        "addition to AI-generated misinformation,",
      ],
      ["Artificial Intelligence (AI) is transforming the way we communicate", "Artificial intelligence (AI) is transforming the way we communicate"],
      [
        "In addition to AI-generated misinformation, this workshop will also cover broader digital literacy skills, including fact-checking, online scams, and more.",
        "The workshop also covers other digital literacy skills, including fact-checking and spotting online scams.",
      ],
      [
        "Participants will learn how to identify reliable sources, search for the origin of a claim, judge the quality of an article or post, and be equipped to navigate the online world.",
        "Participants will learn how to identify reliable sources, trace claims to their origins, and evaluate articles and posts. These skills can help them navigate the internet.",
      ],
      [
        "a better understanding of Artificial Intelligence are invited",
        "a better understanding of artificial intelligence are invited",
      ],
      [
        "How to Attend Registration required.",
        "Registration is required.",
      ],
      [
        "Computers and space are limited, registration required.",
        "Computers and space are limited. Registration is required.",
      ],
      [
        "decorate and build a pre-printed* model.",
        "decorate and assemble a preprinted model.",
      ],
      [
        /(Participants will leave with a customized winter-themed model\. [^.]+\. )After learning about a topic, the experimentation and note taking parts of the scientific process will be conducted through a craft\./g,
        "$1After learning about a topic, participants will experiment and take notes during a craft project.",
      ],
      [
        "Construcción de modelos impresos en 3D ¡Los mundos de la ciencia y arte se juntan en domingos STEAM.",
        "Construcción de modelos impresos en 3D. ¡Los mundos de la ciencia y el arte se juntan los domingos STEAM!",
      ],
      [
        "Participants will leave with a customized winter-themed model. Through a brief lecture and hands-on " +
          "experimenting and creating, STEAM Sundays allow participants to learn about science, technology, " +
          "engineering, and math while working on an art project.",
        "Participants will leave with a customized winter-themed model. At STEAM Sundays, participants learn about " +
          "science, technology, engineering, and math through a brief talk, hands-on experiments, and an art project.",
      ],
      [
        /(Al finalizar, cada participante podrá llevarse a casa un modelo personalizado con temática invernal\. [^.]+\. )Después de aprender sobre cierto tema, la experimentación y el tomar apuntes de este proceso científico se llevarán a cabo por medio de una artesanía\./g,
        "$1Después de aprender sobre un tema, los participantes harán experimentos y tomarán notas mientras trabajan en una manualidad.",
      ],
      [
        "For December, we'll be celebrating the winter holiday season as we construct models that have been 3D printed. " +
          "We'll learn a bit about how 3D printers work and chat about engineering before participants decorate and assemble a preprinted model.",
        "This December, we'll build 3D-printed models to celebrate the winter holidays. " +
          "We'll learn how 3D printers work and talk about engineering before decorating and assembling our models.",
      ],
      [
        "Calabazas Branch Library will be open for extra hours for high school students Only (valid school ID required!) " +
        "We'll have: Snacks; Therapy Dogs; Good vibes.",
        "Calabazas Branch Library will stay open longer for high school students only. A valid school ID is required. " +
        "We'll have snacks, therapy dogs, and good vibes.",
      ],
      [
        "Winner Selection Winners will be announced and contacted",
        "Winners will be announced and contacted",
      ],
      [
        "Learning Goals: By the end, students should be able to: Explain that a circuit needs a complete path for " +
        "electricity to flow. Identify aluminum foil as a conductor. Explain the basic purpose of a battery and LED. " +
        "Understand how a switch opens and closes a circuit. Use the engineering process to improve an existing design.",
        "By the end, students should be able to explain why electricity needs a complete path, identify aluminum foil as " +
        "a conductor, and explain what a battery and an LED do. They'll also learn how a switch opens and closes a " +
        "circuit and use the engineering process to improve an existing design.",
      ],
      [
        "Students will explore the basic components of a simple electrical circuit by identifying conductors and explaining " +
          "how a switch controls a circuit. By the end, students should be able to explain why electricity needs a complete path, " +
          "identify aluminum foil as a conductor, and explain what a battery and an LED do. They'll also learn how a switch opens " +
          "and closes a circuit and use the engineering process to improve an existing design.",
        "Students will explore the parts of a simple electrical circuit and learn how a switch opens and closes it. " +
          "They'll use the engineering process to improve an existing design. By the end, they should be able to identify " +
          "conductors such as aluminum foil, explain why electricity needs a complete path, and describe what a battery and an LED do.",
      ],
      [
        "Join us for Fratello Marionettes' winter extravaganza, \"The North Pole Review\" as we get into the holiday spirit.",
        "Get into the holiday spirit with Fratello Marionettes' winter show \"The North Pole Review.\"",
      ],
      [
        "This music-based production showcases our graceful ice skater Crystal Chandelier, the high-kicking antics of " +
          "the Russian Trepak Dancers, and a trio of dazzling acrobatic penguins. Puppeteers perform in full view of the audience. " +
          "Perfect for family events, corporate parties, or any festive gathering.",
        "The music-based show features ice skater Crystal Chandelier, the high-kicking Russian Trepak Dancers, " +
          "and a trio of acrobatic penguins. The puppeteers perform in full view of the audience.",
      ],
      [
        "a special Christmas themed button making activity",
        "a special Christmas-themed button-making activity",
      ],
      [
        "Lesson Overview: Understand how computers work; Basic terms and vocabulary; Common computer tasks; Working with files.",
        "Learn how computers work, what common tech terms mean, and how to handle everyday tasks and work with files.",
      ],
      [
        "This program is for babies that are not yet walking confidently and their caregivers. Baby Lapsit invites newborns, young infants,",
        "This program is for babies who aren't yet walking confidently and for their caregivers. Baby Lapsit invites newborns, young infants,",
      ],
      [
        "After Storytime concludes, we invite you to Stay & Play! Special toys will be available,",
        "You're invited to Stay & Play after storytime. Special toys will be available,",
      ],
      [
        "Experience the soothing calm of yoga and meditation, as presented by our partner, The Heartfulness Institute, each Saturday. " +
        "Yoga is taught by certified instructors and meditation is taught by a Heartfulness-certified instructor.",
        "The library's partner, the Heartfulness Institute, presents yoga and meditation each Saturday. " +
        "Certified instructors teach yoga, and a Heartfulness-certified instructor leads meditation.",
      ],
      [
        "Teens of all ages are welcome to join our Drop-In Volunteer Hour every second Friday afternoon from 4 PM to 5 PM to help " +
          "with a variety of library tasks, such as creating book displays, tidying up, decorating for holidays, and looking after " +
          "craft materials and supplies.",
        "Teens of all ages can join Drop-In Volunteer Hour every second Friday from 4 PM to 5 PM. Volunteers create book displays, " +
          "tidy up, decorate for holidays, and look after craft materials and supplies.",
      ],
      [
        "A parent signature is required to participate in this program. Please reach out to jeff.brenion@sjlibrary.org for a PDF " +
          "copy of the form that can be printed and signed prior to participating.",
        "A parent must sign the form before you volunteer. Email jeff.brenion@sjlibrary.org for a printable PDF.",
      ],
      [
        "La biblioteca te brindará apoyo para: Abrir una cuenta de correo electrónico; Conectarte a un punto de acceso o a una red " +
          "Wi-Fi; Usar Chromebooks o computadoras; Usar Zoom; Encontrar clases de la biblioteca e inscribirte en ellas; Obtener una " +
          "tarjeta de la biblioteca; Reservar materiales; Usar aplicaciones de la biblioteca; Usar un teléfono móvil; Buscar en " +
          "internet.",
        "La biblioteca te ayuda a abrir una cuenta de correo electrónico, conectarte a un punto de acceso o a una red Wi-Fi y buscar " +
          "en internet. Puedes aprender a usar Chromebooks, computadoras, Zoom y teléfonos móviles. También puedes pedir ayuda para " +
          "encontrar clases de la biblioteca e inscribirte en ellas, obtener una tarjeta de la biblioteca, reservar materiales y usar " +
          "las aplicaciones de la biblioteca.",
      ],
      [
        "Este es un programa presencial organizado en la Sucursal de la Biblioteca Latinoamericana. El personal de la biblioteca o " +
          "un voluntario estará allí para guiarte en todo, pero serás tú quien controle la computadora.",
        "Las sesiones son presenciales en la Biblioteca Latinoamericana. El personal de la biblioteca o un voluntario te guiará " +
          "mientras tú manejas la computadora.",
      ],
      [
        "Young writers in 2nd through 5th grade (ages 7-11) are invited to join us for this creative writing workshop series hosted " +
          "at the Pearl Avenue Branch Library.",
        "Pearl Avenue Branch Library hosts this creative writing workshop series for students in grades 2–5 (ages 7–11).",
      ],
      [
        "This series will run from Tuesday, May 5th to Tuesday, December 15th, 2026.",
        "The series runs from Tuesday, May 5, to Tuesday, December 15, 2026.",
      ],
      [
        "Grab your project and join us every week in the Almaden Library living room (behind the Tech Center where the newspapers " +
          "and magazines are kept) for crochet, knitting, embroidery, tatting, and conversation with other crafters.",
        "Bring your project to the weekly gathering for crochet, knitting, embroidery, tatting, and conversation. The group meets in " +
          "the Almaden Library living room (behind the Tech Center where the newspapers and magazines are kept).",
      ],
      [
        "Are you between the ages of 5 and 12 and want to learn Vietnamese? Tully Branch Library will be offering a class for " +
          "children to learn basic Vietnamese language, grammar, spelling, dictation, writing, and reading. In-person registration " +
          "required at Tully Library.",
        "Children ages 5 to 12 can learn basic Vietnamese at Tully Branch Library. The class covers grammar, spelling, dictation, " +
          "writing, and reading. Registration is required in person at Tully Library.",
      ],
      [
        "Looking for a safe place to study? We got you! Calabazas Branch Library will stay open longer for high school students " +
          "only.",
        "Calabazas Branch Library will stay open late for high school students only.",
      ],
      [
        "Bring a friend and learn more about what to expect with volunteering this year.",
        "Bring a friend to learn what to expect as a volunteer this year.",
      ],
      [
        "If you are new to volunteering with the San Jose Public Library, please visit the Teens Reach: Community Service webpage " +
          "for more information. Please make sure to create your online volunteer account (click \"Sign Me Up\" under Evergreen Branch " +
          "Library) and attend an Evergreen Teens Reach meeting.",
        "If you're new to volunteering with the San José Public Library, visit the Teens Reach: Community Service page. Click " +
          "\"Sign Me Up\" under Evergreen Branch Library to create your online volunteer account, then attend an Evergreen Teens Reach " +
          "meeting.",
      ],
      [
        "Join us for a fun, hands-on workshop where students in grades 4-7 and their parents/caregivers explore how AI works " +
          "through interactive activities, discussion, and creative challenges.",
        "Students in grades 4–7 and their parents or caregivers explore how AI works through hands-on activities, discussion, and " +
          "creative challenges.",
      ],
      [
        "Participants will learn what AI is, what it does well, where it falls short, and why it's important to use a \"check " +
          "before you trust\" mindset.",
        "Participants will learn what AI is, what it does well, where it falls short, and why it's important to check its answers " +
          "before trusting them.",
      ],
      [
        "Please join us for Family Movie Club at the Joyce Ellington Branch Library as we watch The Polar Express, a movie about a " +
          "young boy who embarks on a magical Christmas Eve train ride to the North Pole, where he discovers the wonder of believing " +
          "in Santa Claus. Families are invited to relax and enjoy this fun movie together in a welcoming community setting.",
        "In The Polar Express, a young boy takes a magical Christmas Eve train ride to the North Pole. Along the way, he discovers " +
          "the joy of believing in Santa Claus. Join Family Movie Club at the Joyce Ellington Branch Library for the screening.",
      ],
      [
        "Popcorn will be provided, and we will have coloring pages available for those who prefer a quiet activity during the " +
          "movie.",
        "The library will provide popcorn. Coloring pages will be available for anyone who wants a quiet activity during the " +
          "movie.",
      ],
      [
        "Our monthly evening book club meets on the third Wednesday of every month to discuss a fiction book. Newcomers welcome! " +
          "Our upcoming selections are: October:",
        "Our evening book club meets on the third Wednesday of each month to discuss a work of fiction. Newcomers are welcome! " +
          "October:",
      ],
      ["March (silicon Valley Reads)", "March (Silicon Valley Reads)"],
      ["Middle and high school students welcome to join us for creating custom keychains or charms.", "Make a custom keychain or charm."],
      [
        "Create your own personalized acrylic or wooden keychain by drawing it out on paper, then scanning it with our Glowforge " +
          "and getting it engraved and cut (print) out while you watch. Alternatively, pick a black & white image to engrave into " +
          "your keychain or add custom text.",
        "Draw your design on paper, then scan it with the Glowforge. Watch as it engraves and cuts your design in acrylic or wood. " +
          "You can also choose a black-and-white image or add custom text.",
      ],
      [
        "Supplies limited to 1 single-sided keychain per participant. Please Note: You can bring a prepared design in advance. Be " +
          "sure that your design is black on white paper and there isn't shading.",
        "Supplies are limited to 1 single-sided keychain per participant. If you bring a design, draw it in black on white paper " +
          "without shading.",
      ],
      [
        "On average, a maximum of 8 teens can create a custom keychain or charm during this program.",
        "Typically, up to 8 teens can make a keychain or charm during the program.",
      ],
      [
        "This program tends to take the entire hour and a half time period as it can take anywhere between 5 and 15 minutes to cut " +
          "each keychain, based on complexity. Please be prepared to stay the entire length of the program to wait for your " +
          "keychain.",
        "Each keychain takes 5 to 15 minutes to cut, depending on the design. Plan to stay for the full hour and a half to get " +
          "yours.",
      ],
      [
        "This program is free. No pre-registration required. This program is specifically for Middle and High Schoolers. Adult " +
          "caregivers and younger siblings will be asked to sit in the Teen Reading Room while they wait.",
        "The program is free and open only to middle and high school students. No advance registration is required. Adult " +
          "caregivers and younger siblings will be asked to wait in the Teen Reading Room.",
      ],
      [
        "This program is geared for pre-walking children and their parents or caregivers. Baby Lap-Sit Storytime invites newborns, " +
          "infants, and their caregivers to learn together by strengthening their relationship with each other through stories, " +
          "songs, bounces, tickles, rhymes, books, and play.",
        "Parents and caregivers can bring babies who aren't walking yet to Baby Lap-Sit Storytime. Bond with your baby through " +
          "stories, songs, bounces, tickles, rhymes, books, and play.",
      ],
      [
        "Registering for an appointment is optional. If you register for an appointment, it can start at any time between 3 p.m. " +
          "and 4:30 p.m.",
        "Appointments are optional and can start anytime between 3 p.m. and 4:30 p.m.",
      ],
      [
        "When there is space, walk-ins starting between 3 p.m. and 4:30 p.m. are also welcome.",
        "Walk-ins are welcome between 3 p.m. and 4:30 p.m. as space allows.",
      ],
      [
        "Whether your child is a fluent English or Spanish reader or is still building their confidence, Reading Buddy in English " +
          "and Spanish provides a welcoming space to practice reading skills, celebrate bilingual literacy, and foster a lifelong " +
          "love of reading—especially for students enrolled in dual-language immersion programs.",
        "Fluent readers and children still building confidence can practice reading in either language. The program encourages " +
          "bilingual literacy and a love of reading, especially for students in dual-language immersion programs.",
      ],
      [
        "Our library volunteer Ms. Jenny will be available in the children's picture book area to read picture books to children.",
        "Library volunteer Ms. Jenny will read aloud to children in the picture book area.",
      ],
      [
        "Children ages 8-14 are invited to this fun, in-person introduction to stop motion animation. Participants will use the " +
          "Stop Motion Studio app to make simple stop motion animations using paper. Participants will have an opportunity to " +
          "showcase their work at the end of the session. iPad devices will be provided to all participants.",
        "Children ages 8–14 can learn stop-motion animation in person. They'll use paper and the Stop Motion Studio app to make a " +
          "simple animation and can share it at the end of the session. Each participant will have an iPad to use.",
      ],
      [
        "Come join us to learn how to create a digital collage of images, quotes and affirmations for the new year! We will be " +
          "using the Keynote app to design our vision boards, learn how to highlight our goals and celebrate your inspiration to " +
          "stay focused in the next year!",
        "Use the Keynote app to make a digital vision board for the new year. Choose images, quotes, and affirmations that reflect " +
          "your goals and help you stay focused.",
      ],
      [/Recommended ages (\d+)\+ Free\.(?= No registration required\.)/g, "Recommended for ages $1 and up. Free."],
      [
        "Topics range widely according to the interests of those who attend. All skill levels are welcome; however, this program is best suited for those with a basic ability to converse in English.",
        "Topics vary with participants' interests. All skill levels are welcome, but the group is best suited to people who can hold a basic conversation in English.",
      ],
      [
        "Join us for an intensive hour where we discuss and analyze short works of literature, including short stories, poetry, and essays. " +
          "Because participants are expected to write in response to our selected readings, you will need to contact the librarian before each scheduled discussion for all materials. " +
          "Beverages and refreshments will be served at each meeting.",
        "Spend an hour discussing and analyzing short stories, poetry, and essays. Contact the librarian before each discussion to get the materials. " +
          "Participants are expected to write a response to the readings. Drinks and other refreshments will be served at each meeting.",
      ],
      [
        "Baby Lapsit invites newborns, infants, babies, and their caregivers to learn together by strengthening their relationship with each other through stories, songs, bounces, tickles, rhymes, books, and play.",
        "Babies and their caregivers can learn and bond through stories, songs, bounces, tickles, rhymes, books, and play.",
      ],
      [
        /After [Ss]torytime concludes, we invite you to Stay & Play[.!]/g,
        "After storytime, families are invited to Stay & Play.",
      ],
      [
        /The [Ss]torytime librarian will join in the fun with special toys, giving babies and parents time to connect\./g,
        "The librarian will join babies and parents for playtime with special toys.",
      ],
      [
        "Each week of STEM Saturday brings a new set of tasks to challenge us. Sessions are not related, so participants should register for each session they wish to attend.",
        "Each STEM Saturday session has its own activities. Register separately for each session you want to attend.",
      ],
      [
        /Learn to play and have fun with chess! In this program, kids will learn the basics of chess, practice clever strategies, solve fun puzzles, and challenge new friends to friendly matches\. All skill levels are welcome—from beginners to experienced young players! Recommended for children ages (\d+)-(\d+)\. Free\. Space limited\. Registration required\./g,
        "Kids of all skill levels can learn chess basics, practice strategies, solve puzzles, and play friendly matches. The library recommends the club for children ages $1–$2. The club is free, but space is limited and registration is required.",
      ],
      [
        /Learn basic reading, writing, speaking, and listening skills for free! This class meets in person at Hillview Branch Library and is led by a certified English instructor in collaboration with Overfelt Adult Education Center at no cost\. Starts: ([A-Z][a-z]+ \d{1,2}, \d{4}); Meets: ((?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)days); Instructor: Annalisa Hernandez\. Free\./g,
        "Practice basic English reading, writing, speaking, and listening skills in a free class at Hillview Branch Library. Classes meet in person on $2 beginning $1. Certified English instructor Annalisa Hernandez teaches the class in partnership with Overfelt Adult Education Center.",
      ],
      [
        "Readers provide soothing company to dogs, cats, and critters as they await adoption. As a bonus, new readers gain confidence and " +
          "improve their reading skills.",
        "Reading aloud comforts dogs, cats, and other animals waiting for adoption. It also helps new readers build confidence and improve " +
          "their skills.",
      ],
      [
        "Participating in the Reading to Children program is a great way for children to develop their imagination and spark a love for " +
          "books, reading and learning.",
        "Reading to Children helps young listeners use their imaginations and develop a love of books, reading, and learning.",
      ],
      [
        "Resumes and job position descriptions are reviewed in advance.",
        "Resumes and job descriptions are reviewed in advance.",
      ],
      [
        /Maximum class size is (\d+)\. Although the class is scheduled from (\d{1,2}(?::\d{2})? to \d{1,2}(?::\d{2})? [AP]M), students who finish their projects early are welcome to leave early\./g,
        "The class is limited to $1 students and runs from $2. Students who finish their projects early may leave.",
      ],
      [
        /Si quedan espacios disponibles, los alumnos de grado (\d+) a (\d+) pueden venir el sábado e inscribirse antes de las (\d{1,2}:\d{2})\./g,
        "Si quedan espacios disponibles, los alumnos de $1.º a $2.º grado pueden venir el sábado e inscribirse antes de las $3.",
      ],
      [
        /Aunque la clase está programada de (\d{1,2}(?::\d{2})? a \d{1,2}(?::\d{2})? [ap]\.m\.), los alumnos que terminan sus proyectos antes podrán retirarse si lo desean\./g,
        "La clase está programada de $1, pero los alumnos que terminen sus proyectos antes podrán retirarse.",
      ],
      [
        /Buổi học ngày (\d+ tháng \d+) là buổi học được lặp lại của buổi học ngày (\d+ tháng \d+)\. Buổi học ngày \1, ưu tiên sẽ được dành cho những học sinh chưa tham gia buổi học ngày \2\./g,
        "Buổi học ngày $1 có cùng nội dung với buổi học ngày $2. Buổi học ngày $1 ưu tiên học sinh chưa tham gia buổi học ngày $2.",
      ],
      [
        /nếu vẫn còn chỗ trống, học sinh lớp (\d+)-(\d+) có thể đến trực tiếp vào thứ Bảy nếu đến trước (\d+ giờ chiều) để điểm danh\. Lớp học tối đa là (\d+) học sinh\./g,
        "nếu vẫn còn chỗ trống, học sinh từ lớp $1 đến lớp $2 có thể đến trực tiếp vào thứ Bảy và điểm danh trước $3. Lớp học có tối đa $4 học sinh.",
      ],
      [
        "Get general high school or college advice on choosing classes, joining clubs, making study plans or setting career goals, " +
          "networking with teachers or professors, preparing for summer opportunities, and writing resumes or applying for jobs.",
        "Ask about choosing high school or college classes, joining clubs, making study plans, or setting career goals. You can also get " +
          "advice on networking with teachers or professors, preparing for summer opportunities, writing resumes, or applying for jobs.",
      ],
      [
        /Reading Buddies provides students in grades K-(\d+) with an opportunity to improve their reading skills by working one-on-one with (a volunteer from Cambrian Branch Library's Teens Reach|a reading coach)\. Reading Buddies creates a positive reading experience for beginning and developing readers and helps children build confidence as readers\./g,
        "Students in grades K–$1 can practice reading one-on-one with $2. Reading Buddies helps beginning and developing readers build confidence.",
      ],
      [
        /Our One-on-One Reading Tutor for Kids provides students in grades K-(\d+) with an opportunity to improve their reading skills by working one-on-one with a reading coach\. Our reading coach creates a positive reading experience for beginning and developing readers and helps children build confidence as readers\./g,
        "In One-on-One Reading Tutor for Kids, students in grades K–$1 practice reading with a coach. The coach helps beginning and " +
          "developing readers build confidence.",
      ],
      [
        "Math Buddies creates a positive learning experience for students who may be struggling with math or lack confidence as math students.",
        "Math Buddies helps students who find math challenging or want to build confidence.",
      ],
      [
        "They can also help you learn the basics of Microsoft Word, Excel, or web tools such as Google Docs, use the library's " +
          "pay-for-print and photocopy machines, or download apps on your phone or tablet.",
        "You can also learn the basics of Microsoft Word, Excel, or web tools such as Google Docs. Ask for help using the library's " +
          "pay-for-print and photocopy machines or downloading apps to your phone or tablet.",
      ],
      [
        /Children in grades K(?: to |[-–])(\d{1,2}) will discover the joy of reading while improving their reading skills through practice with ([\p{L}'’-]+) on ((?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)days)\./gu,
        "On $3, children in grades K–$1 can practice reading with $2.",
      ],
      [
        /Children will enjoy one-on-one interaction with ([\p{L}'’-]+), who has been trained to create a positive reading experience for beginning and developing readers\./gu,
        "$1 works one-on-one with children and is trained to support beginning and developing readers.",
      ],
      [
        "The reading buddy will listen as children read, help them build confidence, and ask questions about the books to help them understand what they read.",
        "The reading buddy listens and asks questions about the books to help children understand what they read and build confidence.",
      ],
      [
        "Each session is led by library staff who can speak Vietnamese. Free. Registration & placement testing required.",
        "Library staff who speak Vietnamese lead each session. The class is free. Registration and a placement test are required.",
      ],
      [
        /Improve your math skills and apply them through fun math-related activities! Participants will focus on a variety of math concepts and do hands-on math activities in this weekly drop-in program\. For children in grades (\d+)[-–](\d+) only\./g,
        "This weekly drop-in club is open only to children in grades $1–$2. Kids explore math concepts through hands-on activities.",
      ],
      [
        /Instruction on the week's concept will occur during the first (\d+)[-–](\d+) minutes, so please arrive on time\./g,
        "Please arrive on time. The group spends the first $1–$2 minutes learning about the week's topic.",
      ],
      [
        "Storytime is designed to accommodate a mix of ages and invites the entire family to participate in early literacy activities " +
          "such as stories, songs, rhymes, fingerplays, and movement activities. Storytime is a fun and interactive experience for the " +
          "whole family that promotes the joys of reading and learning for all ages.",
        "Read, sing, rhyme, and move together. Stories and fingerplays help children of different ages build early literacy skills.",
      ],
      [
        "This bridge program is designed for adults who are passionate about bridge and are looking to enhance their game with regular " +
          "practice and social interaction. The atmosphere is relaxed and welcoming, making it an ideal setting to engage with fellow " +
          "bridge enthusiasts and to refine your strategies.",
        "Adults can meet other bridge players, practice regularly, and refine their strategies in a relaxed setting.",
      ],
      [
        "Families will have the opportunity to experiment with AI tools, practice asking better questions, and discover how AI can " +
          "support creativity, learning, and problem-solving.",
        "Families can try AI tools, practice asking better questions, and explore how AI can help them learn, create, and solve problems.",
      ],
      [
        "Parent or caregiver attendance is required. An adult must attend with the student and use their own ChatGPT account or create a " +
          "free account during the workshop. Assistance with account creation will be available if needed.",
        "A parent or caregiver must attend with the student. The adult must use their own ChatGPT account or create a free one during the " +
          "workshop. Help is available to set up an account.",
      ],
      [
        "Need tech assistance? Drop by for personalized support at our Tech Drop-Ins. Whether it's software updates, data transfers, or " +
          "general computer queries, our experts are here to help. Explore affordable internet options, navigate ACP transitions, and " +
          "discover a wealth of technology resources. Let's tackle your tech challenges together.",
        "Tech Drop-Ins offer personalized help with software updates, data transfers, and general computer questions. You can also explore " +
          "affordable internet options, get help with ACP transitions, and find other technology resources.",
      ],
      [
        "Join us for a bilingual storytime for children while adults have the opportunity to participate in a workshop presented by Next " +
          "Door Solutions. The workshop will explore the foundations of healthy relationships, including communication, mutual respect, " +
          "personal boundaries, and building positive connections.",
        "While children enjoy bilingual storytime, adults can join a workshop on healthy relationships led by Next Door Solutions. Learn " +
          "how to communicate, show mutual respect, set personal boundaries, and build positive connections.",
      ],
      [
        "Learning to read is hard, and practicing reading out loud can be a challenge. Kids can come practice reading out loud to dogs. " +
          "Reading to dogs can help reduce the stress of practicing reading. Children are encouraged to come to the library early to pick " +
          "their book before the program begins.",
        "Reading aloud to a dog can help children feel more at ease as they practice. Come to the library early to choose a book.",
      ],
      [
        "Come join our meditation program to help relax your body and mind, and improve your overall health and well-being.",
        "Join a meditation session to relax your body and mind. The program aims to improve your overall health and well-being.",
      ],
      [
        "Generously sponsored by the Friends of the Joyce Ellington Branch Library.",
        "The Friends of the Joyce Ellington Branch Library sponsor this program.",
      ],
      [
        "This event is part of our Winter Holidays and Christmas celebrations at the library. #sjplsantavisit",
        "This event is part of the library's Winter Holidays and Christmas celebrations.",
      ],
      LIBRARY_GRADE_RANGE_EDIT,
      [
        "Write Santa's address on your envelope, add a stamp, and drop it in the Santa mailbox.",
        "Address the envelope to Santa, add a stamp, and drop your letter in the Santa mailbox.",
      ],
      [
        "This interactive enrichment program for students in grades 2 to 5 combines the principles of classical education with " +
          "hands-on activities that bring mathematics, language arts, history, science, and literature to life. Through games, " +
          "crafts, experiments, storytelling, role-play, and collaborative projects, participants will strengthen critical " +
          "thinking, problem-solving, creativity, and communication skills while exploring new ideas in a supportive and " +
          "engaging environment.",
        "Students in grades 2 to 5 explore math, language arts, history, science, and literature through a mix of classical " +
          "education and hands-on activities. Games, crafts, experiments, storytelling, role-play, and group projects help " +
          "students think critically, solve problems, use their creativity, and communicate clearly.",
      ],
      [
        "Learn the basics of Sphero Bolt robots via app on iPads provided to each participant.",
        "Learn to control a Sphero Bolt robot with an app. Each participant will have an iPad to use.",
      ],
      [
        "We will cover instructions to roll, aim, control the LEDs, change heading, and detect collisions among other fun activities. " +
          "Once you have command over the basics, you can also challenge yourself with Sphero instructions through simple coding activities. " +
          "There are modules/activities of varying levels to accommodate various skill levels.",
        "Practice aiming the robot, making it roll, controlling its LEDs, changing direction, and detecting collisions. " +
          "Then try simple coding activities to give the robot instructions. Activities are available for different skill levels.",
      ],
      [
        "Caregivers get a chance to connect. Don't miss out on this chance to celebrate the joys of play while connecting with other families in the community. " +
          "It's a wonderful way to learn through play and create lasting memories together!",
        "Caregivers can get to know other families while the children play.",
      ],
      [
        / on Monday-Friday (?=between \d{1,2}:\d{2} [AP]M and \d{1,2}:\d{2} [AP]M to set up a free one-on-one counseling appointment\.)/g,
        " Monday through Friday ",
      ],
      [
        "Space available. Medicare Without Stress — Free, Unbiased Help. Confused about Medicare? You don't have to figure it out alone.",
        "Appointments are available.",
      ],
      [
        "to set up a free one-on-one counseling appointment. Appointments are available. " +
          "HICAP (Health Insurance Counseling and Advocacy Program) provides free, unbiased, and " +
          "confidential counseling to help you understand your Medicare and Medi-Cal options. Our counselors do not sell " +
          "insurance or recommend plans—we're here to help you make informed decisions. HICAP offers free one-on-one appointments at Evergreen Branch Library.",
        "to book a time. Free one-on-one appointments are available at Evergreen Branch Library. " +
          "HICAP (Health Insurance Counseling and Advocacy Program) offers unbiased, confidential help with Medicare " +
          "and Medi-Cal decisions. Its counselors do not sell insurance or recommend plans.",
      ],
      [
        "Do you have questions about Medicare or Medi-Cal? Sourcewise's HICAP counselors offer one-on-one counseling for " +
          "those looking to make an informed decision about their Medicare and Medi-Cal options. HICAP counselors answer questions about",
        "Sourcewise's HICAP counselors explain your Medicare and Medi-Cal options in a one-on-one session. They answer questions about",
      ],
      [
        "prescription drug coverage (Part D), supplemental insurance (Medigap), Medicare programs for people with limited incomes, " +
          "Medicare and Medi-Cal options, and how to avoid Medicare fraud.",
        "prescription drug coverage (Part D), and supplemental insurance (Medigap). They can also discuss Medicare programs " +
          "for people with limited incomes, Medicare and Medi-Cal options, and how to avoid Medicare fraud.",
      ],
      [
        "Get Help With: Medicare Enrollment. Original Medicare (Part A & B). Medicare Advantage Plans (Part C). " +
          "Prescription Drug Coverage (Part D). Supplemental Insurance (Medigap). Limited Income Programs for Medicare. " +
          "Medicare and Medi-Cal Options. Tips for Avoiding Medicare Fraud.",
        "Counselors can explain Medicare enrollment, Original Medicare (Parts A and B), Medicare Advantage plans (Part C), " +
          "prescription drug coverage (Part D), and supplemental insurance (Medigap). They can also discuss Medicare programs " +
          "for people with limited incomes, Medicare and Medi-Cal options, and how to avoid Medicare fraud.",
      ],
      [
        "Bring a book that you have read that fits into our monthly theme. Come for recommendations, reviews and rapport.",
        "Bring a book you've read that fits the month's theme. Share reviews and recommendations with other readers.",
      ],
      [/(All are welcome!) Upcoming Book Themes: (?=January \d+: New Year, New You!)/g, "$1 "],
      ["New Year, New You!: Kick off", "New Year, New You! Kick off"],
      ["Romance: Fall in love with a classic romance novel", "Romance. Fall in love with a classic romance novel"],
      [
        "Clean out your bookshelf and read a book you have been meaning to read but haven't yet or rediscover a book you may have forgotten about.",
        "Clear out your bookshelf and pick up a book you've been meaning to read, or rediscover one you'd forgotten about.",
      ],
      ["Read a manga, graphic novel or comic book.", "Read a manga, graphic novel, or comic book."],
      [
        'Transition to the "spooky season" with sci-fi reads including apocalyptic, cyberpunk, dystopian, time travel, and more.',
        "Ease into spooky season with apocalyptic fiction, cyberpunk, a dystopian novel, or a time travel story.",
      ],
      ["Horror/Gothic literature.", "Horror and Gothic Literature."],
      ["a contemporary, supernatural or gothic tale.", "a contemporary, supernatural, or Gothic tale."],
      [
        "Non-fiction November. Dive into nonfiction and select a true story, memoir or educational text.",
        "Nonfiction November. Choose a true story, memoir, or educational text.",
      ],
      [
        "Earn community service credit by helping with library programs and promotion and representing teens' perspectives.",
        "Earn community service credit by helping run and promote library programs and sharing teens' perspectives.",
      ],
      [
        "Learn about teen volunteer opportunities and more by attending our monthly meetings - every Third Wednesday of each month - and have your say!",
        "Join us on the third Wednesday of each month to learn about volunteer opportunities and have your say.",
      ],
      [
        "San José Public Library Storytimes are in alignment with the City's Education and Digital Literacy Initiative.",
        "San José Public Library storytimes align with the city's Education and Digital Literacy Initiative.",
      ],
      ["Please bring you camera or phone", "Please bring your camera or phone"],
      [
        "Santa will try to accommodate as many pictures with children as possible.",
        "Santa will try to pose for photos with as many children as possible.",
      ],
      [
        "Free. In-person. No registration required. Suitable for intermediate English learners. " +
          "We invite you to practice your English speaking and listening skills through our weekly conversation club! " +
          "Each session is conducted in person by a library volunteer. A prompt will be given at the time of instruction, " +
          "allowing for unscripted conversation beyond the textbook.",
        "Intermediate English learners can practice speaking and listening at this free weekly conversation club. " +
          "A library volunteer leads each in-person session and gives the group a prompt to start the conversation. No registration required.",
      ],
      [
        /All supplies will be provided\. December (\d+) - Polar Bear craft\. Free\. No registration required\. While supplies last\./g,
        "The December $1 project is a polar bear craft. The program is free. No registration required. Materials are available while supplies last.",
      ],
      [
        "Through guided instruction and practice using real competition math problems, participants will learn how to break down problems and solve them step-by-step.",
        "With guidance, participants will practice breaking down real competition math problems and solving them step by step.",
      ],
      [
        /Prepare for the prestigious MOEMS Math Olympiad competition or get better at mathematics! All sessions will be held online using Zoom\. Children ages (\d+)[-–](\d+) will learn how to solve difficult math problems as preparation for the MOEMS math competition in middle school\./g,
        "Children ages $1–$2 can sharpen their math skills and prepare for the middle school MOEMS competition. All sessions take place on Zoom.",
      ],
      [
        /Looking to make new friends and have fun at the same time\? Teen Craft & Connect \(ages (\d+)[-–](\d+)\) is a welcoming weekly program created to help teens hang out, get creative, and build real connections in a friendly, relaxed setting\./g,
        "Teens ages $1–$2 can make crafts and meet new friends each week at Teen Craft & Connect.",
      ],
      ["Free supplies provided while they last.", "Supplies are free while they last."],
      ["No registration—just show up and be ready to have fun!", "No registration is required. Just drop in."],
      [
        "No registration or appointment required. Just drop by and ask for assistance.",
        "No registration or appointment is required. Just drop by and ask for help.",
      ],
      [
        /Best for youth ages (\d+)[-–](\d+)\. Supplies are limited; registration required\./g,
        "The program is best suited to children ages $1–$2. Supplies are limited. Registration is required.",
      ],
      [
        "This program will be presented in English. This demonstration excludes printing personal files and teaching participants how to create files.",
        "The demonstration will be in English. The presenters won't print personal files or teach you how to create files.",
      ],
      [/Free\. Recommended for ages (\d+)[-–](\d+)\./g, "This free program is recommended for ages $1–$2."],
      [
        "Family Storytime is designed to accommodate a mix of ages and invites the entire family to participate in early literacy " +
          "activities such as stories, songs, rhymes, fingerplays, and movement. Storytime is a fun and interactive experience for " +
          "the whole family that promotes the joys of reading and learning for all ages.",
        "Families with children of different ages can build early literacy skills through stories, songs, rhymes, fingerplays, and movement.",
      ],
      [
        "The librarian will also be there to answer any questions, recommend books, and talk to families!",
        "Families can ask the librarian questions, get book recommendations, or stay to chat.",
      ],
      ...SJPL_STORYTIME_ADMISSION_EDITS,
      [
        "This program is developed to align with the Early Education Quality Standards.",
        "This program was developed to align with the Early Education Quality Standards.",
      ],
      [
        "San José Public Library Storytimes are developed to align with the Early Education Quality Standards.",
        "San José Public Library storytimes are designed to align with the Early Education Quality Standards.",
      ],
      // The separate pre-registration requirement applies even after signup closes.
      [
        /Children ages (\d+)[-–](\d+) are invited to register for this educational STEM program where they will explore viruses through interactive presentations, hands-on virus modeling, and a Patient Zero game demonstrating the spread of viruses\.(?= Free\. Pre-registration is required\.)/g,
        "In this STEM program, children ages $1–$2 explore viruses through interactive presentations and hands-on modeling. " +
          "A game called Patient Zero shows how viruses spread.",
      ],
      [
        "Boost your English conversation skills with our volunteer instructor, Ms. Veena, in a welcoming and respectful setting tailored for adult learners. " +
          "Improve your speaking and listening abilities, broaden your vocabulary, participate in discussions on current events, and more—all at no cost.",
        "Adults can practice English conversation for free with Ms. Veena, a volunteer instructor. " +
          "Discuss current events, build your vocabulary, and practice speaking and listening.",
      ],
      [
        "Berryessa Branch Library presents an in-person adult English Language Learner (ELL) Conversation Club. " +
          "Are you looking for a place to practice your English conversation skills in a fun, welcoming and safe environment? " +
          "Our English Language Learners (ELL) Conversation Club offers a respectful environment for adult learners of English " +
          "to practice speaking English in everyday situations. Learners of all levels are welcome!",
        "Adults can practice everyday English in person at Berryessa Branch Library's English Language Learner (ELL) Conversation Club. " +
          "The club welcomes learners of all skill levels.",
      ],
      [
        "This program is held in person at Educational Park Branch Library. Are you looking for a place to practice your English conversation skills " +
          "in a fun, welcoming and safe environment? Look no further! Our English Language Learners (ELL) Conversation Club gives adults a " +
          "respectful setting to practice everyday English conversation.",
        "The English Language Learners (ELL) Conversation Club meets in person at Educational Park Branch Library. " +
          "Adults can practice everyday English in a welcoming, respectful setting.",
      ],
      [
        "Our English Language Learners (ELL) Conversation Club creates a welcoming and respectful environment for adult learners of English " +
          "to practice their English conversation skills with a trained facilitator. This program is meant for intermediate or advanced-level learners, not for beginners.",
        "The English Language Learners (ELL) Conversation Club is for adults at the intermediate and advanced levels. " +
          "A trained facilitator helps participants practice speaking English.",
      ],
      [
        "Join us for winter playdates at the library! These events offer a fantastic opportunity for little ones and their caregivers to come together for fun-filled moments. " +
          "Don't miss out on this chance to celebrate the joys of winter while connecting with other families in the community. " +
          "It's a wonderful way to learn through play and create lasting memories together!",
        "Young children and their caregivers can meet other families and learn through play at the library's winter playdates.",
      ],
      [
        /To join Teens Reach, you must be (\d+)[-–](\d+) years of age, have a strong interest in the library, enjoy working with people of all ages and cultures, and be willing to learn new skills\./g,
        "To join Teens Reach, you must be $1–$2 years old and have a strong interest in the library. " +
          "You must also enjoy working with people of all ages and cultures and be willing to learn new skills.",
      ],
      [
        "As a bonus, Teens Reach members can earn community service hours through participation in meetings and activities.",
        "Members can earn community service hours by taking part in meetings and activities.",
      ],
      [/(\d+)-(\d+) minutes of stories and songs\b/g, "$1–$2 minutes of stories and songs"],
      [
        /This program is best for children ages (\d+)[-–](\d+) with their caregivers, but all children with caregivers are welcome\./g,
        "The program is best suited to children ages $1–$2. Children of any age are welcome with a caregiver.",
      ],
      [/Superhero Obstacle Course \(ages (\d+)-(\d+)\)/g, "Superhero Obstacle Course (ages $1–$2)"],
      [
        "Join us for a fun and exciting tutoring program led by two high school students, Addison and Sarah! " +
          "Their goal is to make learning an enjoyable and rewarding experience for every student. Through engaging games, creative activities, " +
          "and interactive lessons, they help students strengthen their English and math skills while building confidence and discovering the joy of learning.",
        "High school students Addison and Sarah use games, creative activities, and interactive lessons to help children build confidence in English and math.",
      ],
      [
        /Come learn, play, and succeed! Perfect for children ages (\d+)[-–](\d+)! Free\. No registration required\./g,
        "This free program is best suited to children ages $1–$2. No registration is required.",
      ],
      [
        /This club is intended for ages (\d+)-(\d+), but all families are welcome\./g,
        "This club is intended for ages $1–$2, but all families are welcome.",
      ],
      [
        "Pre-registration is not required, and children may drop in to hear a story any time during the program.",
        SJPL_READING_DROP_IN,
      ],
      [
        /This program is best suited for preschoolers and children in grades K(?: to |[-–])(\d+) and will be held in the (Children's(?: Picture Book)?) area\./g,
        "The program is best suited to preschoolers and students in grades K–$1. It takes place in the $2 Area.",
      ],
      [
        /In One-on-One Reading Tutor for Kids, students in grades K[-–](\d+) practice reading with a coach\. The coach helps beginning and developing readers build confidence\./g,
        "Beginning and developing readers in grades K–$1 can build confidence by practicing one-on-one with a reading coach.",
      ],
      [
        "Our reading coach will listen to children read and provide support in phonics, sight words, and comprehension. Students can bring " +
          "their favorite book or choose from the available selection at the Cambrian Branch Library to read aloud to their reading coach.",
        "The coach listens as children read aloud and helps with phonics, sight words, and comprehension. Children can bring a favorite " +
          "book or choose one at Cambrian Branch Library.",
      ],
      [
        "Help your child build confidence and strengthen their English or Spanish reading skills in a fun and supportive environment! " +
          "Children in kindergarten through 3rd grade are invited to read aloud in English or Spanish to trained teen volunteers who will " +
          "offer encouragement and help with pronunciation when needed.",
        "Children in kindergarten through 3rd grade can read aloud in English or Spanish to trained teen volunteers. The volunteers offer " +
          "encouragement and help with pronunciation as needed.",
      ],
      [
        "Children will enjoy one-on-one or small-group interaction with our volunteers Mike, Sally, and Matt. Kids are also welcome to " +
          "practice reading to one of the volunteers.",
        "Volunteers Mike, Sally, and Matt read with children one-on-one or in small groups. Children can also practice reading aloud to a " +
          "volunteer.",
      ],
      [
        "Do you need help using a computer? Want to set up an email account? Stop by the Edenvale Branch Library for one-on-one computer " +
          "help with our Tech Mentor! The tech mentor can help you with tasks such as setting up an email account, sending email, and " +
          "searching the web. Free.",
        "Get free one-on-one computer help at Edenvale Branch Library. A tech mentor can show you how to set up an email account, send " +
          "email, and search the web.",
      ],
      [
        "Do you need help using a computer? Want to set up an email account? Stop by the Santa Teresa Branch Library for a session with our " +
          "experienced volunteer! They can help you set up an email account, write and send emails, use attachments, search the web, and " +
          "enter data.",
        "A volunteer at Santa Teresa Branch Library can show you how to set up an email account, write and send emails, and use " +
          "attachments. Learn to search the web and enter data.",
      ],
      [
        "Stop by the West Valley Branch Library for one-on-one computer help with our experienced, friendly Tech Mentor! Our Tech Mentor " +
          "volunteer can help you learn the basics of Microsoft Word and Excel, set up an email account, and use social networks like Facebook.",
        "A volunteer tech mentor at West Valley Branch Library offers one-on-one computer help. Learn the basics of Microsoft Word and " +
          "Excel, set up an email account, or use social networks like Facebook.",
      ],
      [
        "Do you need help using the computer? Don't know how to send an email or set up a Zoom meeting? Our tech mentor can help!",
        "A tech mentor can show you how to use a computer, send an email, or set up a Zoom meeting.",
      ],
      [
        "Confused by your computer? Get personalized tech assistance. Help is available for basic tasks such as printing, using email, " +
          "connecting to Wi-Fi, creating documents, and accessing library resources",
        "Get personalized help with computer basics, including printing, using email, connecting to Wi-Fi, creating documents, and " +
          "accessing library resources",
      ],
      [
        "We can also provide basic instructions for using devices such as laptops, smartphones, and e-readers.",
        "You can also learn the basics of using a laptop, smartphone, or e-reader.",
      ],
      [
        "Need help printing or using Word and Excel? Want to set up an email account? Have questions about tech security or accessing " +
          "SJPL's online resources? Volunteer tech mentors can help with basic tasks and more advanced troubleshooting.",
        "Ask volunteer tech mentors about printing, Word and Excel, email setup, tech security, or access to SJPL's online resources. They " +
          "can help with basic tasks and more advanced troubleshooting.",
      ],
      [
        "Build up your knowledge and boost your confidence with technology! Learn the essentials for your work and personal life. Learn how " +
          "computers work, what common tech terms mean, and how to handle everyday tasks and work with files. Use your own device or borrow " +
          "one of ours during the program!",
        "Learn how computers work and what common tech terms mean. Practice managing files and handling everyday tasks at work and at home. " +
          "Bring your own device or borrow one during the program.",
      ],
      [
        "A tech mentor can help you set up and use email, download and use apps, make video calls with tools like Zoom, FaceTime, and " +
          "Google Meet, browse the internet, use search engines, run simple searches, and use the SJPL website and digital resources.",
        "A tech mentor can show you how to set up and use email, download and use apps, and make video calls with tools like Zoom, " +
          "FaceTime, and Google Meet. You can also learn to browse the web, run simple searches, and use SJPL's website and digital resources.",
      ],
      [
        "A Tech Mentor can help with basic smartphone, tablet, and computer tasks. Examples include setting up and using email, downloading " +
          "and using apps, making video calls with Zoom, FaceTime, or Google Meet, browsing the web, running simple searches, navigating the " +
          "SJPL website and digital resources, and using the 311 app.",
        "A tech mentor can help you use a smartphone, tablet, or computer. Learn to set up and use email, download and use apps, and make " +
          "video calls with Zoom, FaceTime, or Google Meet. You can also browse the web, run simple searches, explore SJPL's website and " +
          "digital resources, or learn to use the 311 app.",
      ],
      [
        "Please note: Tech Mentor support is limited to basic technology questions.",
        "Help is limited to basic technology questions.",
      ],
      [
        "In this free interactive workshop, participants will learn how to identify AI-generated images, videos, and voice recordings. They " +
          "will also learn about the real-world effects of AI-generated misinformation and how to reduce them. The workshop also covers other " +
          "digital literacy skills, including fact-checking and spotting online scams. Participants will learn how to identify reliable " +
          "sources, trace claims to their origins, and evaluate articles and posts. These skills can help them navigate the internet.",
        "In this free, interactive workshop, learn to spot AI-generated images, videos, and voice recordings. Explore how AI-generated " +
          "misinformation affects people and how to limit its impact. The workshop also covers fact-checking and spotting online scams. Learn " +
          "to identify reliable sources, trace claims to their origins, and evaluate articles and posts.",
      ],
      [
        "'Tis the season for giving, and we're here to help! Join us and our Teens Reach volunteers at the library and let us take care of " +
          "the finishing touches on your holiday presents. We'll carefully wrap them with beautiful paper, ribbons, and bows, all provided " +
          "free of charge. Available while supplies last.",
        "Library staff and Teens Reach volunteers will wrap your holiday gifts for free while supplies last. Paper, ribbons, and bows are " +
          "included.",
      ],
      [
        "Santa will be making a special appearance at the library for pictures. Please bring your camera or phone to capture the magic. " +
          "There will also be treats for kids to take home! Please note that Santa will need to return to his workshop after his visit. Santa " +
          "will try to pose for photos with as many children as possible.",
        "Bring a camera or phone for pictures with Santa at the library. Santa will try to pose with as many children as possible before " +
          "returning to his workshop. Kids can take home treats.",
      ],
      [
        "The presentation is designed to be easy to understand, engaging, and appropriate for community members with little or no technical " +
          "background.",
        "The presentation is designed for people with little or no technical background.",
      ],
      [
        "Storytime is a fun and interactive experience for a mix of ages. The whole family can take part in early literacy " +
          "activities such as stories, songs, rhymes, fingerplays, and movement activities. Children of all ages and their " +
          "parents or caregivers can enjoy reading and learning together.",
        "Children of all ages and their families or caregivers can build early literacy skills through stories, songs, " +
          "rhymes, fingerplays, and movement.",
      ],
      [
        "Stay after storytime for our Stay and Play session, where kids can enjoy hands-on activities, toys, and social " +
          "playtime together.",
        "After storytime, children can play together with toys and try hands-on activities at Stay and Play.",
      ],
      [
        /^Join your community to help beautify your Edenvale Branch Library\. Take part in this opportunity to Volunteer Away Your Fines at a rate of (\$\d+(?:\.\d{2})?) per hour\. This is a perfect opportunity for anyone who is interested in volunteering away their library fines or gaining service hours for school or work, or who just wants to volunteer\./g,
        "Help spruce up the library. You can work off library fines at $1 per hour, earn service hours for school or work, " +
          "or simply volunteer.",
      ],
      [
        /Details and Requirements: Must arrive by (\d{1,2}:\d{2} [ap]\.m\.) to sign in at the Information Desk; Must sign a waiver form provided \(parents must sign for those under the age of (\d+)\); Must be able to commit to the full session \((\d{1,2}:\d{2} [ap]\.m\.) to (\d{1,2}:\d{2} [ap]\.m\.)\); anyone under the age of (\d+) must volunteer alongside a parent\/guardian; No experience or special skills necessary; Training and supplies will be provided\./g,
        "Arrive by $1 to sign in at the information desk. Sign the provided waiver. A parent must sign for anyone under $2. " +
          "Volunteers must stay for the full session, from $3 to $4 Anyone under $5 must volunteer with a parent or guardian. " +
          "No experience or special skills are needed. Training and supplies are provided.",
      ],
      [
        "Join local artist Kristina Eng for a cheerful watercolor workshop creating a handmade winter greeting card.",
        "Paint a winter greeting card with local artist Kristina Eng.",
      ],
      [
        /Each participant will create one folded (\d+)×(\d+)" watercolor card from (\d+)×(\d+)" watercolor paper, perfect for sharing warm wishes with friends or family\./g,
        "You'll make one folded $1-by-$2-inch card from a $3-by-$4-inch sheet of watercolor paper.",
      ],
      [
        "Explore simple shapes, bright colors, and easy watercolor techniques to paint winter-inspired motifs such as " +
          "snowy landscapes, evergreen branches, snowflakes, and cozy seasonal details.",
        "Use simple shapes, bright colors, and basic watercolor techniques to paint snowy landscapes, evergreen branches, " +
          "snowflakes, and other winter details.",
      ],
      [
        "Enjoy a relaxing, creative experience in a welcoming, beginner-friendly environment. All supplies provided. " +
          "No experience necessary! Free. No registration required. This program is generously sponsored by The Friends of the Rose Garden Branch Library.",
        "Beginners are welcome at this free workshop. All supplies are provided. No registration required. " +
          "The Friends of the Rose Garden Branch Library sponsor the workshop.",
      ],
      [
        "They can also help you submit an online job application or a government document, or learn to use a new online " +
          "tool.",
        "They can also show you how to submit a job application or government document online. You can ask for help learning " +
          "a new online tool, too.",
      ],
      [
        "Advance registration is encouraged. Drop-ins are also considered.",
        "The library encourages advance registration when spots are available. Drop-ins are also considered.",
      ],
      [
        "Bilingual family storytime is geared for a mix of ages and invites the entire family to participate in early " +
          "literacy activities such as stories, rhymes, fingerplays, and movement activities.",
        "Families can build early literacy skills together through bilingual stories, rhymes, fingerplays, and movement. " +
          "Children of different ages are welcome.",
      ],
      [
        /After storytime, families are invited to Stay & Play\. Age-appropriate toys are available for (\d+) minutes after storytime\./g,
        "Stay & Play follows storytime, with age-appropriate toys available for $1 minutes.",
      ],
      [
        /Storytime: (\d{1,2}:\d{2}) - (\d{1,2}:\d{2}) am; Stay & Play: \2 - (12:\d{2}) pm\./g,
        "Storytime runs from $1 to $2 a.m. Stay & Play runs from $2 a.m. to $3 p.m.",
      ],
      [
        /Después de que concluya la hora del cuento, ¡las familias están invitadas a quedarse y jugar! Por (\d+) minutos después de la hora del cuento, habrá juguetes especiales y apropiados para la edad disponibles para mantener la diversión\.(?= Hora de cuentos:)/g,
        "Después del cuento, las familias pueden quedarse a jugar durante $1 minutos con juguetes adecuados para cada edad.",
      ],
      [
        /Hora de cuentos: (\d{1,2}:\d{2}) - (\d{1,2}:\d{2}) am; Stay & Play: \2 - (12:\d{2}) pm\./g,
        "La hora del cuento es de $1 a $2 a.m. Stay & Play es de $2 a.m. a $3 p.m.",
      ],
      [
        "Learn how these practices can support the emotional well-being of cancer patients and caregivers while gaining " +
          "valuable cancer awareness information.",
        "The session covers cancer awareness and how these practices can support the emotional well-being of people with " +
          "cancer and their caregivers.",
      ],
      [
        "no registration is required. -- Descubre ejercicios sencillos de respiración",
        "no registration is required. Descubre ejercicios sencillos de respiración",
      ],
      [
        "Santa's elves need help to silence jingle bells! Join us for Mission Jingle Bells where each participant will " +
          "receive a clear plastic fillable ornament and a single jingle bell. Participants will get to choose from a variety " +
          "of materials to see what will help muffle the jingle bell's sound.",
        "Help Santa's elves silence jingle bells! In Mission Jingle Bells, each participant gets a clear, fillable plastic " +
          "ornament and one bell. Try different materials to see which ones muffle the sound.",
      ],
      [
        /Recommended for children ages (\d+)-(\d+)\. Parents and caregivers are welcome to accompany their child\./g,
        "The program is recommended for children ages $1–$2. Parents and caregivers are welcome to accompany their child.",
      ],
      [
        "This program is held in person at Alviso Branch Library. English Language Learners (ELL) Conversation Clubs create " +
          "a welcoming and respectful environment for adult learners of English to practice their English conversation skills. " +
          "Clubs meet bi-weekly with a trained facilitator courtesy of Alviso Branch Library.",
        "Adults learning English can practice speaking together in person at Alviso Branch Library. The club meets biweekly " +
          "in a welcoming, respectful setting with a trained facilitator provided by the library.",
      ],
      [
        "Join us for socializing, finding new friends, networking, making jokes, learning to play Dungeons & Dragons, and " +
          "having fun with art! Insiders programs are geared towards teens and adults with developmental and intellectual " +
          "disabilities.",
        "Meet new friends, network, share jokes, learn to play Dungeons & Dragons, and make art. Insiders programs are " +
          "designed for teens and adults with developmental and intellectual disabilities.",
      ],
      [
        /Intended for ages (\d+)-(\d+), but all families are welcome\. This week we'll be making flying reindeer! Let's see whose will fly the farthest!/g,
        "The club is designed for ages $1–$2, but all families are welcome. This week, build flying reindeer and see which " +
          "one flies the farthest.",
      ],
      [
        /Join us for a fun afternoon of stories and a craft for children ages (\d+)[-–](\d+) years in the picture book area\./g,
        "Children ages $1–$2 can enjoy stories and a craft in the picture book area.",
      ],
      [
        /This monthly program will take place on the (\d+(?:st|nd|rd|th) [A-Z][a-z]+day) of the month, focusing on a special subject: September: Back-to-School; October: Halloween; November: Thanksgiving; and December: Santa \/ holidays\./g,
        "The program meets on the $1 of each month. Themes include going back to school in September, Halloween in October, " +
          "Thanksgiving in November, and Santa and the holidays in December.",
      ],
      [
        /Our Nintendo Switch console is available for teens to play after school\. Controllers and games may be checked out at the Information Desk for in-library use only\. For teens (\d+)[-–](\d+)\./g,
        "Teens ages $1–$2 can play Nintendo Switch after school. Check out controllers and games at the information desk for " +
          "use only in the library.",
      ],
      [
        "Attendees will be required to sign an Exercise Program Waiver and Release of Liability form.",
        "All attendees must sign an Exercise Program Waiver and Release of Liability form.",
      ],
      [
        "All attendees will be required to observe the library's Safety Guidelines.",
        "Everyone must follow the library's Safety Guidelines.",
      ],
      [
        /Please contact Sarah Kishler at ([\w.+-]+@[\w.-]+) or (\d{3}-\d{3}-\d{4}) to let us know what time you would like to come in\./g,
        "To request a time, email Sarah Kishler at $1 or call $2.",
      ],
      [/LEGO Duplo [Bb]locks/g, "LEGO DUPLO blocks"],
      [
        "To manage space, adults are asked to stay outside of the class.",
        "Because space is limited, the library asks adults to wait outside the classroom.",
      ],
      [
        "Are you an expert at video, board, and card games? Do you want to demonstrate your skills or just learn the basics? Or maybe " +
          "you'd like to sink the 8 ball in a game of pool? Join us in the Teen Room at the Hillview Branch Library if you want to play " +
          "video, board, and card games, play some pool, or just hang out!",
        "In the Teen Room at Hillview Branch Library, you can learn the basics of video, board, and card games or show off your " +
          "skills. Try to sink the 8-ball in a game of pool or just hang out.",
      ],
      [
        "Join us at the Calabazas Library on the third Tuesday of every month for our Crafts Club! If you enjoy crafting or would like " +
          "to explore your creative side, we would be happy to have you join us.",
        "The Crafts Club meets at Calabazas Library on the third Tuesday of each month. Beginners and experienced crafters are welcome.",
      ],
      [
        "Learn the basics of English in an inclusive and welcoming environment! Practice using basic vocabulary and grammar, reading " +
          "simple texts, and writing basic sentences.",
        "Practice English in a welcoming class for beginners. Work on vocabulary and grammar, read simple texts, and write sentences.",
      ],
      [
        "Join Las Madres Downtown/Rose Garden for a weekly Tuesday playgroup. Children can play in a safe environment in the Rose " +
          "Garden Library Community Room, and parents can meet and support one another in the Rose Garden and downtown San José area.",
        "Join Las Madres Downtown / Rose Garden for a playgroup on Tuesdays. Children can play in a safe setting in the Rose Garden " +
          "Library Community Room. Parents can meet and support one another in the Rose Garden and downtown San José area.",
      ],
      [
        "Explore your creativity and utilize your engineering skills to build towers, spaceships, forts, and more with LEGO bricks.",
        "Put your engineering skills to work building towers, spaceships, forts, and more with LEGO bricks.",
      ],
      [
        "Build and explore with tons of LEGO bricks. DUPLO bricks are also available for younger children. " +
          "Want to push yourself and try something a little more difficult? Ask the librarian for a LEGO Challenge.",
        "Build with LEGO bricks. For a tougher project, ask the librarian for a LEGO Challenge. " +
          "DUPLO bricks are also available for younger children.",
      ],
      [
        /^All are welcome—from beginners to experienced enthusiasts\. Bring your own project or start a new one as we refine our skills and discuss all things crochet\. A volunteer is available to provide instructions and offer advice to beginners\. Tools and supplies are provided\. The minimum age is (\d+|[a-z]+) years old\./g,
        "Anyone age $1 or older can join the crochet club. All skill levels are welcome. Bring a project or start a new one. " +
          "Practice your skills and talk about crochet with the group. A volunteer can help beginners. Tools and supplies are provided.",
      ],
      [
        "Explore STEM principles of force, direction, and angles through the sport of hockey by creating a model of a hockey stick " +
          "and puck and playing tabletop hockey.",
        "Make a model stick and puck for a game of tabletop hockey. As you play, see how force, direction, and angles affect the puck's motion.",
      ],
      [
        "Come and enjoy a special Christmas-themed button-making activity here at the Hillview Branch. Pick or create your design and turn it into a button. All materials will be provided. Free. No registration required. This event is part of our Winter Holidays and Christmas celebrations at the library.",
        "Choose or create a design and turn it into a Christmas button at the Hillview Branch. The library provides all materials. The activity is free, and no registration is required. It's part of the library's Winter Holidays and Christmas celebrations.",
      ],
      [
        "Create your own custom wooden ornament. Join us every Monday for arts and crafts at the library. Each week will feature a different activity that focuses on building creativity, social-emotional skills, and school readiness skills through art.",
        "Make a wooden ornament of your own. The library offers a different arts and crafts project every Monday. The activities encourage creativity, build social and emotional skills, and help children get ready for school.",
      ],
    ],
    blurb: [
      [
        "Join the whole family for stories, songs, rhymes, fingerplays, and movement activities at Bascom Library on Thursday mornings, with a mix of ages welcome.",
        "Bring the whole family to Bascom Library on Thursday mornings for stories, songs, rhymes, fingerplays, and movement. Children of all ages are welcome.",
      ],
      [
        "Design an object in Tinkercad and print it on a 3D printer at this monthly Monday club meeting.",
        "At the club's monthly meeting on Monday, design an object in Tinkercad and print it on a 3D printer.",
      ],
      [
        "Drop by Edenvale Library to watch anime old and new and meet fellow fans at Nameless Anime Club.",
        "Meet fellow fans at Edenvale Library's Nameless Anime Club and watch classic and newer anime series.",
      ],
      [
        "Flow through a slow-paced, mindful yoga practice with certified instructor Jessica Sunday afternoon.",
        "On Sunday afternoon, certified instructor Jessica leads a slow, mindful yoga practice.",
      ],
      [
        "Learn how a simple electrical circuit works by identifying conductors and seeing how a switch controls the flow, building toward a flashlight.",
        "Explore how a flashlight works by identifying conductors and learning how a switch opens and closes a circuit.",
      ],
      [
        "Fold paper into a sailboat, penguin, frog, or samurai helmet, then decorate it with markers, with staff or a volunteer on hand to help.",
        "Fold a paper sailboat, penguin, frog, or samurai helmet, then decorate it with markers. A staff member or volunteer can help.",
      ],
      [
        /Browse tables of slightly used books for all ages, with a free Christmas book offered with purchase and prices of (\$\d+) for one or (\$\d+) for four\./g,
        "Browse gently used books for all ages. Pay $1 for one or $2 for four. Get a free Christmas book with your purchase.",
      ],
      ["plan the scenes, characters and settings for a stop-motion Christmas movie", "plan the scenes, characters, and settings for a stop-motion Christmas movie"],
      [
        "Get one-on-one help from a tech mentor with computer basics, sending email, or setting up a Zoom meeting, by appointment only.",
        "A tech mentor can help you with computer basics, email, or Zoom. One-on-one sessions are by appointment only.",
      ],
      [
        /Help tidy and clean the Evergreen library as a Branch Buddy, earning credit toward your fines at (\$\d+(?:\.\d{2})?) per hour\./g,
        "Help clean Evergreen Library as a Branch Buddy and earn $1 per hour toward your fines.",
      ],
      [
        "Play bingo with teens and adults with developmental and intellectual disabilities, with caregivers welcome, and meet new friends along the way.",
        "Teens and adults with developmental and intellectual disabilities can play bingo and make friends. Caregivers are welcome.",
      ],
      [
        "Book a free 20-minute phone consultation with an attorney through the online calendar; registration is required and sessions are in English.",
        "Attorneys offer free 20-minute phone consultations in English. Registration through the online calendar is required.",
      ],
      [
        "Play bingo, make friends, and socialize at a free session for teens and adults with developmental and intellectual disabilities; caregivers can join.",
        "Teens and adults with developmental and intellectual disabilities can make friends and play bingo for free. Caregivers are welcome.",
      ],
      [
        "Search the library for Buddy the elf on the bookshelf, and find him for a chance to win a prize.",
        "Find Buddy the elf at Hillview Branch Library and fill out a raffle ticket for a chance to win a prize.",
      ],
      [
        "Study in the Program Room's extra quiet space after school, with light refreshments provided.",
        "The Program Room has extra space for quiet study after school, with light refreshments.",
      ],
      [
        "Bring your little one and a caregiver for a winter playdate built around hands-on building at the library.",
        "Little ones and their caregivers can try the Wee Build play set at a winter library playdate.",
      ],
      [
        "Join Bascom's teen volunteer group for crafts, games, volunteer projects, and time with peers, held the third Tuesday of each month.",
        "Join Bascom's teen volunteer group on the third Tuesday of each month for crafts, games, volunteer projects, and time with peers.",
      ],
      [
        /^Study in the Almaden Library Program Room, opened as extra quiet space after school during finals\.$/g,
        "Almaden Library opens its Program Room for quiet study after school during finals.",
      ],
      [
        "Study at extended library hours for high school students with a valid school ID, with snacks and therapy dogs on hand.",
        "High school students can stay late at the library to study. Bring a valid school ID. Snacks and therapy dogs will be there.",
      ],
      [
        "Get a clearer picture of artificial intelligence in a free, interactive workshop designed for adults and seniors, with registration requested.",
        "Explore everyday uses of AI and learn to spot AI-generated content and scams in a free workshop for adults and seniors.",
      ],
      [
        "Sing songs, trade rhymes, and move along with early literacy activities built for families with kids of mixed ages.",
        "Families with children of all ages can sing songs, say rhymes, and move together while building early literacy skills.",
      ],
      [
        "Drop in for a free STEM club session on ocean zones, aimed at ages 5 to 10 with all families welcome.",
        "Explore ocean zones at a free drop-in STEM Club session. It's designed for ages 5 to 10, and all families are welcome.",
      ],
      [
        "Learn basic English vocabulary, simple grammar, reading, and sentence writing in a free class taught by a bilingual English-Vietnamese teacher.",
        "Practice basic English vocabulary and grammar, read simple texts, and write sentences in a free class taught by a teacher who speaks English and Vietnamese.",
      ],
      [
        "Learn basic English vocabulary, simple grammar, reading, and sentence writing in a free beginner class at Alum Rock Library.",
        "Practice basic English vocabulary and grammar, read simple texts, and write sentences in a free beginner class at Alum Rock Library.",
      ],
      [
        "models from 3D printed pieces",
        "models from 3D-printed pieces",
      ],
      [
        "Build holiday-season models from 3D-printed pieces at a hands-on session blending science and art.",
        "Explore science and art as you decorate and assemble a 3D-printed model for the holidays.",
      ],
      [
        "Help Santa's elves silence jingle bells in a hands-on STEM challenge using a fillable clear ornament and a single bell.",
        "In this STEM challenge, help Santa's elves test which materials muffle a jingle bell inside a clear, fillable ornament.",
      ],
      [
        "a holiday-spirited puppet production.",
        "a festive puppet production.",
      ],
      SJPL_MOEMS_EDIT,
      [
        "Learn JavaScript coding and robotics by programming a Sphero Bolt on iPads, with a program geared to kids in grades 4-8.",
        "Kids in grades 4–8 can use iPads to program Sphero Bolt robots and learn JavaScript and robotics.",
      ],
      [
        "Learn what a virus actually is and how viruses spread in a kids' science session that starts from the COVID-19 pandemic.",
        "Learn what viruses are and how they spread in a kids' science program that uses the COVID-19 pandemic as an example.",
      ],
      [
        "while learning how energy transfers, air pressure, and projectile motion work.",
        "while exploring energy transfer, air pressure, and projectile motion.",
      ],
      [
        "Swap English and Spanish conversation with neighbors building cross-cultural friendships at Alum Rock Library.",
        "Practice English or Spanish and learn about your neighbors' cultures at Alum Rock Library.",
      ],
      [
        /^Practice English or Spanish in conversation with people from different linguistic and cultural backgrounds, whichever language you're learning\.$/g,
        "Practice English or Spanish with people from different linguistic and cultural backgrounds.",
      ],
      [
        /^Learn chess or play a casual game in the children's area, in an informal program for kids up to 12 and their families\.$/g,
        "Children up to age 12 and their families can learn chess or play a casual game in the children's area.",
      ],
      [
        "Bring a favorite read or pick a new middle or high school level book from the collection, then bedazzle it.",
        "Bring a favorite book or choose one from the library's collection for middle and high school students, then bedazzle it.",
      ],
      [
        "Meet with other teens ages 13-18 in the Community Room for a leadership and volunteer service group.",
        "Meet other teens ages 13–18 in the Community Room to build leadership skills and hear about volunteer opportunities.",
      ],
      [
        "Build winter holiday themed projects with micro:bits, a hands-on intro to basic coding and STEM for kids, teens, and families with no experience needed.",
        "Use micro:bits to build projects themed around the winter holidays. This hands-on introduction to coding and STEM is for kids, teens, and families. No experience is needed.",
      ],
      ["capture a live action shot, then add your own touches", "capture a live-action shot, then add your own touches"],
      [
        "Make holiday ornaments with all supplies provided, in a family-friendly Friday craft session sponsored by the Pearl Avenue Friends of the Library.",
        "Make holiday ornaments at a family-friendly Friday craft session sponsored by the Pearl Avenue Friends of the Library. All supplies are provided.",
      ],
      [
        "Learn clothing alteration and repair basics, and try out a sewing machine on clothes, stuffed animals, or secondhand finds.",
        "Learn basic alteration and repair techniques and try using a sewing machine on clothes, stuffed animals, or secondhand finds.",
      ],
      [
        /^Drop in for free play with (?:LEGOs|Legos) and build whatever your imagination comes up with\.$/g,
        "Drop in for free play with LEGO bricks and build whatever you like.",
      ],
      [
        "Make a snow globe to take home by adding decorations, glitter, and liquid, then shake it and watch it swirl.",
        "Make a snow globe to take home. Add decorations, glitter, and liquid, then shake the globe and watch the glitter swirl.",
      ],
      [
        "Learn to build an animated holiday or New Year's card in Keynote using text, images, outlines, and motion pathing objects.",
        "Create a holiday or New Year's card in Keynote and learn to animate objects along a path.",
      ],
      [
        "Make your own festive felt ornaments in an adult crafts session, no previous experience necessary.",
        "Make festive felt ornaments at this craft session for adults. No previous experience is needed.",
      ],
      [
        "Hear Santa lead a holiday storytime with Mrs. Claus, then stay for photos with them, with kids of all ages and caregivers welcome.",
        "Hear Santa lead a holiday storytime with Mrs. Claus, then stay for photos with them. Children of all ages and their caregivers are welcome.",
      ],
      [
        "Make a bookworms and caterpillars craft at the weekly Wednesday art session, with all supplies provided and no registration needed.",
        "Make a craft featuring bookworms and caterpillars at the weekly Wednesday art session. All supplies are provided, and no registration is needed.",
      ],
      [
        "Build a skate park in a hands-on STEM challenge, a drop-in Monday club for ages 5-10 and their families.",
        "Build a skate park at this drop-in Monday STEM Club session for children ages 5–10 and their families.",
      ],
      [
        "Make winter holiday crafts alongside other adults in a daytime library session built around the season and a recipe swap.",
        "Make winter holiday crafts and swap recipes at a daytime session for adults at Berryessa Library.",
      ],
      ["Make simple stop motion animations with toys and paper", "Make simple stop-motion animations with toys and paper"],
      [
        "Watch a 3D printer in action and learn the basics of designing a project in its software.",
        "Watch a 3D printer in action and learn how its slicing software prepares projects for printing.",
      ],
      [/\bTinkerCAD\b/g, "Tinkercad"],
      [
        /Bring kids ages (\d+[-–]\d+) and their caregivers to a pets-themed storytime, then stay to play at the stuffed-animal "Faux Paws" adoption\./g,
        'Kids ages $1 and their caregivers can join a pet-themed storytime, then stay to play and adopt a stuffed animal at "Faux Paws."',
      ],
      [
        /Code with kids ages (\d+[-–]\d+) on Micro: ?bit boards and MicroBlocks, a visual block language, to see how hardware and software work together\./g,
        "Kids ages $1 can program a micro:bit board with MicroBlocks and see how hardware and software work together.",
      ],
      [
        "Hear author Dr. Thao Ha talk about her memoir on loving, longing for, and losing someone incarcerated, in a community conversation.",
        "Join a community conversation with Dr. Thao Ha about her memoir on loving, longing for, and losing someone who is incarcerated.",
      ],
      [
        "Build with piles of LEGO bricks, with Duplo for younger kids, and ask the librarian for a Lego Challenge if you want something harder.",
        "Build with LEGO bricks and ask the librarian for a LEGO Challenge if you want a harder build. DUPLO bricks are available for younger kids.",
      ],
      [
        "Build with LEGO bricks and ask the librarian for a LEGO Challenge if you want a harder build. DUPLO bricks are available for younger kids.",
        "Create your own LEGO design or ask the librarian for a LEGO Challenge. Younger kids can use DUPLO bricks.",
      ],
      [
        "Paint a handmade winter greeting card in a watercolor workshop led by local artist Kristina Eng.",
        "Paint a winter greeting card in watercolor with local artist Kristina Eng.",
      ],
      ["one-on-one or small group storytime", "one-on-one or small-group storytime"],
      [
        "Shop a large collection of used books at the King Library's fundraising book sale, cash or card accepted.",
        "Browse a large collection of used books at the King Library's fundraising sale. Cash and credit cards are accepted.",
      ],
      [
        "Get free one-on-one tech mentoring in Vietnamese for smartphones, app downloads and video calls with family at this Friday afternoon session.",
        "Get free one-on-one tech help in Vietnamese this Friday afternoon. Ask about smartphones, downloading apps, or making video calls with family.",
      ],
      [
        "Ask your questions about basic computer skills, from operating systems and files to email, apps, and navigating the Internet, at this Q&A hour.",
        "Bring your basic computer questions to this hour-long Q&A. Topics include operating systems, working with files, email, apps, and browsing the web.",
      ],
      [
        "Bring a specific tech question or a curiosity about computers and devices, and talk it through one on one with the " +
        "library's tech mentor.",
        "Bring a tech question or come to learn more about computers and other devices in a one-on-one session with the library's " +
        "tech mentor.",
      ],
      [
        "Drop off new, unwrapped toys in package at the Teens Reach volunteers' toy drive, which donates to a local community organization.",
        "Drop off new, unwrapped toys in their original packaging at the Teens Reach volunteers' toy drive. Donations go to a local community organization.",
      ],
      ["LEGO and Duplo pieces", "LEGO and DUPLO pieces"],
      [
        "Meet Santa Dale at the Willow Glen Library, gather around for holiday books, and pose for a photo with him.",
        "Meet Santa Dale and pose for a photo at Willow Glen Library. Children and teens under eighteen can take home a free book while supplies last.",
      ],
      [
        "Design and string your own beaded bracelet with charms in this STEM-themed jewelry making craft session.",
        "Design and string a bracelet with beads and charms in this STEM craft session.",
      ],
      [
        "Create winter holiday buttons at Hillview Library, picking two designs in same or different sizes to take home as pins.",
        "Make two winter holiday pins at Hillview Library. Choose designs in matching or different sizes.",
      ],
      [
        "Sort and classify items, practice making predictions, and finish a matching check to learn how AI makes decisions.",
        "Sort and classify items, make predictions, and do a matching exercise to learn how AI makes decisions.",
      ],
      [
        "Fold paper into a sailboat, penguin, frog or samurai helmet, then decorate it with markers, using the supplies and instructions provided at your own pace.",
        "Fold a paper sailboat, penguin, frog, or samurai helmet at your own pace, then decorate it with markers. Supplies and instructions are provided.",
      ],
      [
        "Sing songs, rhymes, and movement activities with the whole family at Joyce Ellington Library.",
        "Sing songs, recite rhymes, and get moving with the whole family at Joyce Ellington Library.",
      ],
      ["Hong Kong style Mahjong", "Hong Kong-style Mahjong"],
      [
        "Learn Hong Kong-style Mahjong, from what the tiles mean to how to build sets and win, whether beginner or seasoned.",
        "Learn what the tiles mean and how to build sets and win at Hong Kong-style Mahjong. Beginners and experienced players are welcome.",
      ],
      [
        "Write a letter to Santa and learn how to put your Christmas wishes on paper, in a program for 2nd graders and up.",
        "Kids in 2nd grade and up can learn how to write a letter to Santa and put their Christmas wishes on paper.",
      ],
      [
        "Bring your little scientist to Calabazas Library for Thursday STEAM Club, with hands-on activities in robots, engineering, science, and making.",
        "Bring your little scientist to Calabazas Library on Thursdays to explore robotics, engineering, and science through hands-on projects.",
      ],
      [
        "Get one-on-one computer help from the Tech Mentor at Edenvale Library, whether you need basics or an email account set up.",
        "Meet one-on-one with a tech mentor at Edenvale Library for help with computer basics, including setting up an email account.",
      ],
      [
        "Join Mandarin stories and songs together with your family at Calabazas Library.",
        "Bring your family to Calabazas Library for stories and songs in Mandarin.",
      ],
      [
        "Learn line dance steps in an indoor class led by volunteer instructor Audrey Chen, set to music.",
        "Practice line dancing indoors to music with volunteer instructor Audrey Chen.",
      ],
      [
        "Watch kids read one-on-one or in small groups with a librarian at Joyce Ellington Library.",
        "Kids can join a librarian one-on-one or in a small group at Joyce Ellington Library. They can also practice reading aloud.",
      ],
      [
        "Grab provided coloring sheets and pencils and unwind in the Bascom Library lobby on Monday afternoons.",
        "Color in the Bascom Library lobby on Monday afternoons. The library provides coloring sheets and pencils.",
      ],
      [
        "Learn interview prep and networking tactics from an SJPL Business Librarian for your next job hunt.",
        "Get tips on interviewing and networking from an SJPL business librarian.",
      ],
      [
        "Practice speaking, listening, reading, writing, vocabulary, and grammar in a free, beginning-level non-credit ESL reading and writing course at Edenvale Library.",
        "Beginning English learners can practice reading, writing, speaking, and listening in this free, noncredit class at Edenvale Library. The class also covers vocabulary and grammar.",
      ],
      [
        "Sing songs, hear stories, and do rhymes, fingerplays, and movement activities with your whole family at a storytime for mixed ages.",
        "Bring the whole family to storytime for songs, stories, rhymes, fingerplays, and movement. Children of all ages are welcome.",
      ],
      [
        "Make a train craft at the library's weekly Wednesday art session, with supplies provided while they last and no registration required.",
        "Make a train craft at the library's weekly Wednesday art session. Supplies are available while they last. Drop in without registering.",
      ],
      [
        "Sing and move along to bilingual Vietnamese and English songs, rhymes, and a craft with the family.",
        "Sing and move to songs and rhymes in Vietnamese and English, then make a craft together.",
      ],
      [
        "Get one-on-one, hands-on help with 3D printing at Calabazas Library, with guided support aimed at beginners.",
        "Practice 3D printing with one-on-one help at Calabazas Library. The session is designed for beginners.",
      ],
      [
        "Sing, move, and listen to stories together at Seven Trees Library, where early literacy activities are set up for families with children of mixed ages.",
        "Families with children of all ages can sing, move, and listen to stories at Seven Trees Library.",
      ],
      [
        "Join the whole family for stories, songs, rhymes, fingerplays, and movement activities at Alum Rock Library, with ages mixed together.",
        "Bring the whole family to Alum Rock Library for stories, songs, rhymes, fingerplays, and movement.",
      ],
      [
        "Bring the kids to Music and Movement in the King Library Children's Room, held every Wednesday.",
        "On Wednesdays, bring the kids to the King Library Children's Room for stories, songs, and movement.",
      ],
      [
        "Join a Wednesday afternoon STEAM session with activities ranging from robots to engineering, science and making.",
        "Make things, try robotics, or explore engineering and science at this Wednesday afternoon STEAM Club.",
      ],
      [
        "Join a leadership and volunteer service group for teens ages 13-18, meeting Wednesday afternoons to earn volunteer hours and take on leader roles in the library.",
        "Teens ages 13–18 can earn volunteer hours and take on leadership roles at the library. The group meets on Wednesday afternoons.",
      ],
      [
        "Practice reading skills aloud to gentle, trained assistance dogs at the library.",
        "Practice reading aloud to gentle, trained assistance dogs at the library.",
      ],
      [
        "Hang out with other teens making crafts and new friends at Calabazas Library.",
        "Make crafts and meet other teens at Calabazas Library.",
      ],
      [
        "Let your kids play in the Rose Garden Library Community Room while you meet and swap support with other local parents at this weekly playgroup.",
        "At this weekly playgroup, children can play in the Rose Garden Library Community Room while local parents meet and support one another.",
      ],
      [
        "Join the whole family for stories, songs, rhymes, fingerplays, and movement activities at this early literacy storytime with a mix of ages.",
        "Children of all ages and their families can enjoy stories, songs, rhymes, fingerplays, and movement that build early literacy skills.",
      ],
      ["Play bingo for a chance at a variety of prizes; this session is for adults 18 and older.", "Adults 18 and older can play bingo for a chance to win a variety of prizes."],
      [
        "Play Pokémon TCG with tutorial decks that teach the rules, and build a deck from library cards.",
        "Learn the Pokémon Trading Card Game with a tutorial deck or build your own with the cards provided.",
      ],
      [
        "Make an iron-on mini drawstring bag from several designs, with supplies provided free and no registration required, alongside other teens.",
        "Join other teens to decorate a mini drawstring bag. Choose from several iron-on designs. Supplies are free, and no registration is required.",
      ],
      [
        "Drop by Edenvale Library and ask a tech mentor your computer questions, learning at your own pace in English or Chinese.",
        "Drop by Edenvale Library for computer help in English or Chinese. A tech mentor can help you learn at your own pace.",
      ],
      [
        "Bring your pre-walking baby to listen to stories and rhymes built for little ones.",
        "Bring your pre-walking baby for stories and rhymes.",
      ],
      [
        "Bring your baby to sing, bounce and read through stories, songs, rhymes and play with other caregivers at Baby Lapsit Storytime.",
        "Join other caregivers for stories, songs, and rhymes at Baby Lapsit Storytime, with time to bounce and play with your baby.",
      ],
      [
        "Learn the basics of Swift, the language for iOS and macOS apps, working at your own pace in the Swift Playgrounds app.",
        "Learn the basics of Swift, the language for iOS and macOS apps, working at your own pace in the Swift Playground app.",
      ],
      [
        "Join a literary discussion with fellow readers in the library Community Room, where newcomers are welcome at the Willow Glen Library Book Club.",
        "Join fellow readers for the Willow Glen Library Book Club in the library's Community Room. Newcomers are welcome.",
      ],
      [
        "Build towers, spaceships, forts and more from LEGO bricks at Seven Trees Library, a club recommended for children 5 and older.",
        "Build towers, spaceships, forts, and more with LEGO bricks at Seven Trees Library. The club is recommended for children ages 5 and older.",
      ],
      ["Forevery Young by Hayley Mills", "Forever Young by Hayley Mills"],
      ["Practice English speaking through guided dialogues", "Practice speaking English through guided dialogues"],
      [
        "Sit down one-on-one with a reading coach to build reading skills, designed for students in grades K-3.",
        "Students in grades K-3 can work one-on-one with a reading coach to build their skills.",
      ],
      ["an LGBTQ+ friendly space", "an LGBTQ+-friendly space"],
      [
        "Bring your questions on printing, Word, Excel, email setup, or tech security to volunteer tech mentors who offer advice and problem-solving.",
        "Bring your questions about printing, Word, Excel, email setup, or tech security to volunteer tech mentors.",
      ],
      [
        "Work through tutoring sessions led by two high school students, Addison and Sarah, who aim to make learning enjoyable.",
        "High school students Addison and Sarah help children practice English and math through games, creative activities, and interactive lessons.",
      ],
      [
        "Drop in for open arts and crafts activities with all supplies provided, no registration needed.",
        "Drop in for arts and crafts. All supplies are provided, and no registration is required.",
      ],
      [
        "Practice your English speaking in a weekly online conversation club led by a trained facilitator for adult learners.",
        "A trained facilitator leads this weekly online conversation club for adults who want to practice speaking English.",
      ],
      [
        "in a free beginning non-credit ESL Reading & Writing 1 course with Evergreen Valley College.",
        "in Evergreen Valley College's free, noncredit ESL Reading & Writing 1 course for beginners.",
      ],
      [
        "Learn to crochet in a beginner-friendly club where each week builds on the last, and the current project is a scarf.",
        "Learn to crochet in a beginner-friendly club. Each week builds on the last, and the current project is a scarf.",
      ],
      ["for stories, songs, and rhymes read in Japanese.", "for stories, songs, and rhymes in Japanese."],
      ["in Swift Playgrounds, with no experience required.", "in Swift Playground, with no experience required."],
      SJPL_VEXCODE_EDIT,
      [
        "Make projects in the TeenHQ Maker Space, with 3D printers, a Glowforge, sewing machines, a Cricut and a button press for middle and high schoolers.",
        "Middle and high schoolers can make projects in the TeenHQ Maker Space using 3D printers, a Glowforge, sewing machines, a Cricut, and a button press.",
      ],
      ["the TeenHQ Maker Space", "the TeenHQ MakerSpace"],
      [
        /^Use the TeenHQ MakerSpace for 3D printers, a poster printer, Glowforge, sewing machines, Cricut, button press and craft supplies, with room for five teens at a time\.$/g,
        "Use 3D printers, a poster printer, a Glowforge, sewing machines, a Cricut, a button press, and craft supplies at TeenHQ MakerSpace. Up to five teens can use the equipment at a time.",
      ],
      [
        /^Hear kids read one-on-one or in small groups with volunteers Mike, Sally, and Matt at Willow Glen Library\.$/g,
        "Kids can read one-on-one or in small groups with volunteers Mike, Sally, and Matt at Willow Glen Library.",
      ],
      [
        "Kids can read one-on-one or in small groups with volunteers Mike, Sally, and Matt at Willow Glen Library.",
        "At Willow Glen Library, kids can listen to stories or practice reading with volunteers Mike, Sally, and Matt. They can take part one-on-one or in small groups.",
      ],
      [
        "Try hands-on STEM activities during Thanksgiving break, from Buzz Off to hovercrafts to stop motion animation, for ages 8-12, free and drop-in.",
        "Kids ages 8-12 can drop in for free STEM activities over Thanksgiving break, including Buzz Off, hovercrafts, and stop-motion animation.",
      ],
      ["Practice your Spanish speaking skills with other learners", "Practice speaking Spanish with other learners"],
      ["on a first-come basis.", "on a first-come, first-served basis."],
      ["completed the ARTrepreneur entrepreneur program", "completed the ARTrepreneur program"],
      ["in this hands-on kids and teens workshop.", "in this hands-on workshop for kids and teens."],
      [
        "Drop in for a hands-on STEAM activity, from robots to engineering to science to making, with supplies available while they last.",
        "Drop in to explore robotics, engineering, or science through hands-on projects. Supplies are available while they last.",
      ],
      [/^Have (grades \d+-\d+) dive into\b/g, "Students in $1 can dive into"],
      [/\bIcan\b/g, "ICAN"],
      ["Lego challenges", "LEGO challenges"],
      ["build reading confidence and love of books.", "build reading confidence and a love of books."],
      ["Build towers, spaceships, and forts out of LEGO Bricks", "Build towers, spaceships, and forts out of LEGO bricks"],
      [
        "Practice doing tech tasks yourself with personalized, Spanish-language help at the Biblioteca Latinoamericana, so you can stop waiting on family for help.",
        "Get personalized tech help in Spanish at the Biblioteca Latinoamericana and practice doing the tasks yourself.",
      ],
      ["free play with Legos", "free play with LEGOs"],
      [
        /(?:Have|Sip) tea and biscuits while chatting with neighbors at this monthly library meetup[;,] bring your own cup\./g,
        "Have tea and biscuits with neighbors at this monthly library meetup. Bring your own cup if you like.",
      ],
      ["Sip an English-style tea service", "Enjoy an English-style tea service"],
      [/\bApple pencils\b/g, "Apple Pencils"],
      [/a huge collection of (?:Lego|LEGO) and Duplo bricks/g, "a huge collection of LEGO and DUPLO bricks"],
      [/\bziploc bag\b/g, "Ziploc bag"],
      ["a librarian-issued Lego Challenge.", "a librarian-issued LEGO Challenge."],
      ["short stop motion animations with the Stop Motion Studio app", "short stop-motion animations with the Stop Motion Studio app"],
      ["Trade Pokemon cards", "Trade Pokémon cards"],
      ["from a SJPL Works Business Librarian", "from an SJPL Works business librarian"],
      ["Pair up with a teen reading coach for one-on-one practice as a grades TK-5 reading buddy.", "Students in grades TK-5 can pair up with a teen reading coach for one-on-one reading practice."],
      ["at Hillview Library; bring your own mat, no registration needed.", "at Hillview Library; bring your own mat. No registration needed."],
      ["create art alongside other kids, no registration needed.", "create art alongside other kids; no registration needed."],
      [/^Join stories, songs\b/g, "Join us for stories, songs"],
      [
        "Join us for stories, songs, rhymes, and movement activities with the whole family at Stay & Play storytime.",
        "Bring the whole family for stories, songs, rhymes, and movement, then stay to play.",
      ],
      ["Listen to stories and join activities honoring", "Listen to stories and join in activities honoring"],
      ["Dress up in costume and join crafts, treats, and a parade at Berryessa Library's free Halloween party, no registration needed.", "Dress up in costume for crafts, treats, and a parade at Berryessa Library's free Halloween party. No registration needed."],
      ["a 15-20 minute session", "a 15-20-minute session"],
      [
        "Get one-on-one math tutoring from a volunteer in a 15-20-minute session at the library.",
        "Get 15 to 20 minutes of one-on-one math tutoring from a volunteer at the library.",
      ],
      ["Watch K-3 readers pair with coaches for one-on-one practice at Reading Buddies at Joyce Ellington Library.", "Kids in grades K-3 can practice reading one-on-one with a coach at Joyce Ellington Library."],
      ["Practice English vocabulary and grammar with volunteer instructor Mike in this Spanish-speakers' beginner class.", "Practice English vocabulary and grammar with volunteer instructor Mike in this beginner class for Spanish speakers."],
      ["at a weekly Monday art session", "at a Monday art session"],
      ["in the Group Study Room, in a weekly club for adult learners.", "in the Group Study Room at this weekly club for adult learners."],
      ["help brushing up your computer skills", "help brushing up on your computer skills"],
      ["Sing songs, rhymes, and fingerplays with the", "Sing songs and rhymes, and enjoy fingerplays with the"],
      [
        "Sing songs and rhymes, and enjoy fingerplays with the whole family at Music & Movement, an early literacy program for all ages.",
        "Enjoy songs, rhymes, fingerplays, and movement at an early literacy program for children of all ages and their caregivers.",
      ],
      ["club at Almaden Library, no registration required.", "club at Almaden Library. No registration required."],
      ["Get one-on-one help with your technology questions from the library at Almaden Library.", "Seniors can bring their technology questions to Almaden Library for one-on-one help."],
      ["Make your own foldable sunflower fan at Pearl Avenue Library, with all supplies provided, free, and no registration required.", "Make a foldable sunflower fan at Pearl Avenue Library. Supplies are provided, and the program is free with no registration required."],
      ["Bring assigned homework to the Children's Room and work through it with volunteer coach Delaney, open to kindergarten through 5th grade.", "Students in kindergarten through 5th grade can bring assigned homework to the Children's Room and work through it with volunteer coach Delaney."],
      ["Sing songs, rhymes, and finger plays with your whole family, mixed ages welcome, in an early literacy session built around movement.", "Enjoy songs, rhymes, fingerplays, and movement with the whole family in this early literacy session. All ages are welcome."],
      ["Watch The Peanuts Movie on a library screening", "Watch The Peanuts Movie at a library screening"],
      [
        "Crochet at Tully Library with a volunteer on hand to teach beginners, and use the tools and supplies provided.",
        "Crochet at Tully Library. Tools and supplies are provided, and a volunteer can help beginners.",
      ],
      ["Make a winter trees craft at the library", "Make a craft featuring winter trees at the library"],
      [
        "Drop off new, unwrapped toys at the Teens Reach volunteers' in-person toy drive, which will be donated to a local community organization.",
        "Drop off new, unwrapped toys at the Teens Reach volunteers' in-person toy drive. Donations go to a local community organization.",
      ],
      [
        "Build a parachute, test how air resistance and drag slow its fall, then redesign it to handle a heavier payload.",
        "Build a parachute and test how it uses air resistance to slow its fall. Then redesign it to handle a heavier payload.",
      ],
      [
        "Learn how 3D printing works, try Tinkercad design software, and watch a live demonstration of a 3D printer in action.",
        "Learn how 3D printing works, try the Tinkercad design software, and watch a live 3D printer demonstration.",
      ],
      [
        "Craft your own hot chocolate recipe in this monthly teen food-crafting session that mixes making and eating.",
        "Create your own hot chocolate blend at this monthly food-crafting program for teens.",
      ],
      [
        "Try your voice on animation, commercial, and announcement reads, getting a character type and short script to perform " +
          "into a microphone.",
        "Try voice acting for animation, commercials, or announcements. You'll get a character to play and a short script to " +
          "record.",
      ],
      [
        "Bring a young writer ages 7-11 (grades 2-5) to a creative writing workshop series at the branch library.",
        "Young writers ages 7–11 (grades 2–5) can join a creative writing workshop series at the branch library.",
      ],
      [
        "Try hands-on activities, discussion and creative challenges that show how AI works, together with your grade 4-7 student " +
          "and their parent or caregiver.",
        "Students in grades 4–7 and their parents or caregivers explore how AI works through hands-on activities, discussion, and " +
          "creative challenges.",
      ],
      [
        "Get one-on-one help with computer basics, like setting up an email account, from an experienced volunteer at Santa Teresa " +
          "Library, in English or Tiếng Việt.",
        "Get one-on-one help with computer basics such as setting up email. A Santa Teresa Library volunteer can help in English " +
          "or Tiếng Việt.",
      ],
      [
        "Build simple paper stop motion animations with the Stop Motion Studio app and show your work at the end.",
        "Use paper and the Stop Motion Studio app to make a simple stop-motion animation, then show your work.",
      ],
      [
        "Learn Taiwanese Mahjong by playing, from setting up tiles and understanding them to making sets and winning, with no " +
          "registration needed.",
        "Learn to play Taiwanese Mahjong, from setting up and identifying tiles to making sets and winning a game. No registration " +
          "needed.",
      ],
      [
        "Learn chess basics, practice strategies, solve puzzles and play friendly matches at the kids' chess club, with all skill levels welcome.",
        "Kids of all skill levels can learn chess basics, practice strategies, solve puzzles, and play friendly matches.",
      ],
      ["LEGO and Duplo bricks", "LEGO and DUPLO bricks"],
      [
        "Meet Santa and Councilmember Tordillos, hear a festive storytime, pose for photos, and pick up goody bags, with holiday crafts in the Community Room.",
        "Meet Santa and Councilmember Tordillos at the holiday celebration. Enjoy storytime, photos with Santa, goody bags for kids, and crafts in the Community Room.",
      ],
      [
        "Get help in Spanish with your resume and with searching for job opportunities at the Biblioteca Latinoamericana.",
        "Get help in Spanish with your résumé and job search at the Biblioteca Latinoamericana.",
      ],
      [
        "Make a Christmas-themed button by picking or creating your own design, free and with no registration required.",
        "Choose or create a design for a Christmas button. The activity is free and requires no registration.",
      ],
      [
        "Learn JavaScript coding by programming a Sphero Bolt robot on iPads, making it roll, aim, change heading and detect collisions.",
        "Use JavaScript on an iPad to aim a Sphero Bolt robot and program it to roll, change direction, and detect collisions.",
      ],
      [
        "Hear Christmas stories read aloud at a holiday storytime for children, with festive fun built in.",
        "Children can listen to Christmas stories read aloud at this holiday storytime.",
      ],
      [
        "Join a monthly evening book club that meets the third Wednesday to discuss a fiction title, with newcomers welcome.",
        "The evening book club meets on the third Wednesday of each month to discuss fiction. Newcomers are welcome.",
      ],
      [
        "Watch Fratello Marionettes perform their winter show \"The North Pole Review,\" a holiday-themed marionette production staged on a Sunday afternoon.",
        "Watch Fratello Marionettes perform their holiday puppet show \"The North Pole Review\" on Sunday afternoon.",
      ],
      [
        "Build basic English reading, writing, speaking, and listening skills in a free Overfelt Adult Education class, with a placement test and registration required.",
        "Practice basic English skills in a free Overfelt Adult Education class on reading, writing, speaking, and listening. Registration and a placement test are required.",
      ],
      [
        /Build towers, spaceships and forts from LEGO bricks, with children under (\d+) accompanied by a parent\./g,
        "Build towers, spaceships, and forts with LEGO bricks. A parent must accompany children under $1.",
      ],
      [
        "Play board games from a large selection of new and classic titles at Seven Trees Library, with no registration required.",
        "Choose from new and classic board games at Seven Trees Library. No registration is required.",
      ],
      [
        /Build your own models from LEGO and DUPLO pieces on Saturday morning, with children under (\d+) accompanied by a parent\./g,
        "Build your own models with LEGO and DUPLO pieces on Saturday morning. A parent must accompany children under $1.",
      ],
      [
        "Practice basic English speaking and listening skills in a beginner class for students, with no registration required.",
        "Practice speaking and listening in this beginner English class. No registration is required.",
      ],
      [
        /Learn basic Vietnamese speaking, reading, writing, spelling, and grammar in a class for kids ages (\d+) to (\d+), with in-person registration at the library\./g,
        "Kids ages $1 to $2 can practice speaking, reading, and writing in Vietnamese and learn basic spelling and grammar. Register in person at the library.",
      ],
      [
        "Read aloud to dogs, cats, and small critters waiting for adoption, offering them calm company during a one-hour session open to " +
          "readers of all kinds.",
        "Spend an hour reading aloud to dogs, cats, and small animals waiting for adoption. All readers are welcome.",
      ],
      [
        "Get free one-on-one tutoring from a volunteer and personal advice on basic college readiness at Seven Trees Library.",
        "A volunteer at Seven Trees Library offers free one-on-one tutoring and personal advice on preparing for college.",
      ],
      [
        /Read aloud to ([\p{L}'’-]+), the reading buddy, who listens as kids in grades K to (\d+) practice, in Spanish or English\./gu,
        "Kids in grades K–$2 can practice reading aloud to $1 in Spanish or English.",
      ],
      [
        "Practice beginner English conversation with library staff who speak Vietnamese at Seven Trees Library.",
        "Practice basic English conversation at Seven Trees Library with staff who speak Vietnamese.",
      ],
      [
        "Get one-on-one computer help from a Tech Mentor, such as setting up an email account, at Edenvale Library.",
        "Meet one-on-one with a tech mentor at Edenvale Library for help with computer basics, including setting up an email account.",
      ],
      [
        /Get one-on-one computer help at your own pace from a tech mentor, offered in person in English or (Vietnamese|Spanish)\./g,
        "Meet in person with a tech mentor for one-on-one computer help in English or $1. Learn at your own pace.",
      ],
      [
        "Join other teens for volunteer projects, craft activities, and games while picking up new skills and meeting peers at the library's monthly Teens Reach meeting.",
        "Meet other teens and learn new skills through volunteer projects, crafts, and games at the library's monthly Teens Reach meeting.",
      ],
      [
        /Tackle hands-on math activities and concepts each week in this drop-in club for grades (\d+)[-–](\d+)\./g,
        "Kids in grades $1–$2 can explore math concepts through hands-on activities at this weekly drop-in club.",
      ],
      [
        "Practice conversational English and build vocabulary with other adult learners at an in-person ELL Conversation Club in a welcoming setting.",
        "Meet in person with other adult learners to practice speaking English and build your vocabulary.",
      ],
      [
        "Sit down with a volunteer reader for one-on-one or small group story time that encourages kids' imagination and love of books.",
        "A volunteer reads to children one-on-one or in small groups to spark their imaginations and encourage a love of books.",
      ],
      [
        "Bring your child to Storytime with AAC, a library program for children who use or could benefit from communication besides speech.",
        "Storytime with AAC welcomes children who communicate in ways other than speech or could benefit from doing so.",
      ],
      [
        "Play bridge with fellow adults who want regular practice and social interaction at Cambrian Library.",
        "Meet other adults at Cambrian Library for regular bridge practice.",
      ],
      [
        "Bring the kids to a bilingual storytime while adults join a workshop presented by Next Door Solutions.",
        "Children can enjoy bilingual storytime while adults attend a workshop led by Next Door Solutions.",
      ],
      LIBRARY_GRADE_RANGE_EDIT,
      [
        "Play in outdoor snow on the patio and pose for photos with Santa Claus at 11 a.m.",
        "Play in the snow on the library patio and pose for photos with Santa Claus at 11 a.m.",
      ],
      [
        "Bring your Christmas wishes and tell them to Santa, who stops by the library to hear from visiting children before " +
          "heading back to his workshop.",
        "Tell Santa your Christmas wishes at the library before he heads back to his workshop.",
      ],
      [
        "Learn brining and pickling techniques from Master Food Preserver Twila Guthrie, then assemble your own pickles at a " +
          "build-your-own pickle bar.",
        "Master Food Preserver Twila Guthrie explains brining and pickling. Then try the build-your-own pickle bar.",
      ],
      [
        "Write a letter to Santa on special stationery, color your own stamp, and drop it in the Santa mailbox in the Children's " +
          "Room.",
        "Write a letter to Santa on special stationery and color your own stamp. Drop your letter in the Santa mailbox in the " +
          "Children's Room.",
      ],
      [
        "Learn Sphero Bolt robot basics by steering a spherical robot through obstacles around the library, using an iPad provided to each participant.",
        "Use the iPad provided to steer a Sphero Bolt robot through obstacles around the library.",
      ],
      [
        "Bring your child to a weekly playdate where kids practice sharing, taking turns, and imitating play while caregivers connect.",
        "At this weekly playdate, kids practice sharing, taking turns, and copying each other's actions while caregivers get to know one another.",
      ],
      [
        "Join Wednesday afternoon STEAM Club at Calabazas Library for hands-on projects mixing robots, engineering, science, and making.",
        "Try hands-on robotics, engineering, and science projects at Calabazas Library's Wednesday afternoon STEAM Club.",
      ],
      [
        "Wiggle, rhyme, and sing along with babies and toddlers through picture books, songs, and fingerplays that build language and play.",
        "Wiggle, rhyme, and sing with babies and toddlers. Picture books, songs, and fingerplays encourage play and build language skills.",
      ],
      [
        "Volunteer your time helping tidy the library while working off your overdue fines.",
        "Work off your fines by volunteering to tidy up the library.",
      ],
      [
        "Practice English speaking and listening with a library volunteer through a guided weekly conversation prompt.",
        "Practice speaking and listening in English during a weekly conversation led by a library volunteer.",
      ],
      [
        "Make a polar bear craft at a free drop-in table where all supplies are provided while they last, no registration needed.",
        "Drop in to make a polar bear craft. Supplies are free while they last. No registration is needed.",
      ],
      [
        "Join us for stories, songs, rhymes, and movement activities for the whole family at Family Storytime.",
        "Bring the family for stories, songs, rhymes, and movement activities.",
      ],
      [
        /Join a Zoom session where kids ages (\d+)[-–](\d+) work through difficult math problems to prepare for the MOEMS competition\./g,
        "Kids ages $1–$2 can practice solving math problems on Zoom to prepare for the MOEMS competition.",
      ],
      [/leadership skills with other teens ages (\d+)-(\d+)\./g, "leadership skills with other teens ages $1–$2."],
      [
        "Sharpen your computer basics and boost tech confidence at this free Sunday drop-in session.",
        "Learn how computers work and practice managing files at this free Sunday drop-in session.",
      ],
      [
        "Sit down one-on-one with a Tech Mentor for help with smartphones, tablets, and computer basics.",
        "Get one-on-one help with the basics of using a smartphone, tablet, or computer.",
      ],
      [
        "Learn line dance steps to music with volunteer instructor Audrey Chen in an indoor class for beginners and improvers.",
        "Volunteer instructor Audrey Chen leads an indoor line dancing class for beginners and dancers looking to improve.",
      ],
      [
        "Pose for pictures with Santa using your own camera or phone, and take home treats for the kids.",
        "Bring your camera or phone for photos with Santa. Kids can take home treats.",
      ],
      [
        "Join a family storytime with stories, songs, rhymes, fingerplays, and movement activities, planned for a mix of " +
          "ages.",
        "Families with children of different ages can enjoy stories, songs, rhymes, fingerplays, and movement together.",
      ],
      [
        "Join us for stories, songs, and rhymes with the family, then stay after for open play.",
        "Bring the family for stories, songs, and rhymes, then stay for open play.",
      ],
      [
        "Join the whole family for bilingual stories, rhymes, fingerplays, and movement activities, then stay for play time " +
          "afterward at Hillview Library on Thursday morning.",
        "Join other families at Hillview Library on Thursday morning for bilingual stories, rhymes, fingerplays, and " +
          "movement. Stay afterward to play.",
      ],
      [
        "Sit down with a HICAP counselor for a free one-on-one session on your Medicare and Medi-Cal questions, booked ahead " +
          "by phone.",
        "Call ahead to book a free one-on-one session with a HICAP counselor about Medicare and Medi-Cal.",
      ],
      [
        "Sit down one-on-one with a counselor to get your Medicare and Medi-Cal questions answered, by appointment " +
          "through the library's phone line.",
        "Call to book a one-on-one appointment with a counselor who can answer your Medicare and Medi-Cal questions.",
      ],
      [
        "Learn simple breathing exercises, mindfulness, and meditation techniques for easing stress and anxiety, in a " +
          "session tied to cancer awareness.",
        "In this cancer awareness session, learn breathing, mindfulness, and meditation techniques to help ease stress and " +
          "anxiety.",
      ],
      [
        "Pair up one-on-one with a volunteer reading buddy to build confidence and skills as a young reader.",
        "Young readers can practice one-on-one with a volunteer to build reading skills and confidence.",
      ],
      [
        /Build flying reindeer in a drop-in STEM club for ages (\d+) to (\d+), then see whose flies the farthest\./g,
        "Kids ages $1 to $2 can build flying reindeer at this drop-in STEM club and see which one flies the farthest.",
      ],
      [
        "Join the whole family for stories, songs, rhymes, fingerplays, and movement activities at a mixed-age storytime on Tuesday morning.",
        "Tuesday morning's family storytime welcomes children of different ages for stories, songs, rhymes, fingerplays, and movement.",
      ],
      [
        "Sing, move, and listen to stories with the whole family at Tully Library's storytime, which welcomes a mix of ages.",
        "Families with children of different ages can sing, move, and listen to stories at Tully Library.",
      ],
      [
        "Help beautify the Edenvale library and work off your fines",
        "Help spruce up Edenvale Library and work off your fines",
      ],
      [
        "Join the whole family for stories, songs, rhymes, and movement activities at Calabazas Library.",
        "Bring the whole family to Calabazas Library for stories, songs, rhymes, and movement.",
      ],
      [
        "Make your own custom wooden ornament at a weekly Monday library craft session that builds creativity and school readiness skills.",
        "Make a wooden ornament at the library's Monday craft session. The weekly program encourages creativity and helps children get ready for school.",
      ],
      [
        "Stretch through a gentle yoga class for all levels at Hillview Library; bring your own mat. No registration needed.",
        "Join a gentle yoga class for all levels at Hillview Library. Bring your own mat. No registration is needed.",
      ],
    ],
  },
  "Linden Tree Books": {
    description: [
      ["Draw-OFF!", "draw-off!"],
      ["When people grab her wheelchair, to push her", "When people grab her wheelchair to push her"],
      ["(lots of laughter!) —gather around and enjoy", "(lots of laughter!) — gather around and enjoy"],
      ["beaches of Normandy, France in the famous", "beaches of Normandy, France, in the famous"],
      ["shocking, gruesome, and True stories of the second World War in", "shocking, gruesome, and true stories of the Second World War in"],
      ["Dodging strict nuns, Wanted posters, seasickness, altitude", "Dodging strict nuns, wanted posters, seasickness, altitude"],
      ["for ages 9+! Led by bookseller extraordinaire Lorilee, we hope to introduce", "for ages 9+! The club is led by bookseller extraordinaire Lorilee. We hope to introduce"],
      ["We hope to introduce interested readers to amazing new books and the opportunity to talk about them in a fun, relaxed group setting.", "We aim to introduce readers to new books they can discuss together in a fun, relaxed setting."],
      ["Alexandra Ott, a fast paced adventure novel filled with puzzle solving, a hint of", "Alexandra Ott, a fast-paced adventure novel filled with puzzle-solving, a hint of"],
      ["Materials (paper, pens, etc) will be provided", "Materials (paper, pens, etc.) will be provided"],
      ["workshops led by a talented, published illustrators.", "workshops led by talented, published illustrators."],
      [
        "Join us for a special storytime as author Sahar Shams shares her festive debut picture book, What Does Santa Want for Christmas?",
        "At storytime, author Sahar Shams shares her festive debut picture book, \"What Does Santa Want for Christmas?\"",
      ],
      [
        "Every year, children all around the world ask themselves what they'd like to receive from Santa. But one little boy has a " +
          "different question: What would Santa wish for? Determined, Dorim sets out on a quest to craft the perfect present—but he'll " +
          "need some help from his friends.",
        "While other children think about what they'd like from Santa, Dorim wonders what Santa would like. He sets out to make the " +
          "perfect present with a little help from his friends.",
      ],
    ],
    blurb: [
      [
        "Hear author Claire Wrenn Bobrow read her new picture book, Party Pony!, about a pony who has grown tired of parties.",
        "Hear author Claire Wrenn Bobrow read her new picture book \"Party Pony!\" and find out why the pony has grown tired of parties.",
      ],
      [
        "Hear debut author Sahar Shams read her festive picture book, What Does Santa Want for Christmas?, at a Sunday storytime.",
        "At Sunday storytime, Sahar Shams reads her festive debut picture book \"What Does Santa Want for Christmas?\"",
      ],
    ],
  },
  "Kepler's Books": {
    description: [
      [
        "In Deep Unlearning, Timnit Gebru, one of the most prominent voices in the world speaking truth to power, chronicles",
        "In Deep Unlearning, Timnit Gebru chronicles",
      ],
      [
        /Join leadership and organizational development expert Linda Keegan and The E[Qq] School founder, Genny Rumancik, to explore why\./g,
        "Join Linda Keegan, an expert in leadership and organizational development, and Genny Rumancik, founder of The EQ School, to explore why.",
      ],
      [
        "Yongey Mingyur Rinpoche, world-renowned meditation teacher and founder of the Tergar Mandala of organizations, " +
          "joins us with A World of Difference, his practical, foundational guide to finding peace and freedom in a world of chaos.",
        "Yongey Mingyur Rinpoche, a world-renowned meditation teacher and founder of the Tergar Mandala of organizations, " +
          "discusses A World of Difference, his practical, foundational guide to finding peace and freedom amid chaos.",
      ],
      [
        /Kepler's is bringing Paulina Borsook to our stage along with Nerd Reich author and podcaster Gil Durán(?: - |—)a long-time champion of her work(?: - |—)in conversation with moderator Angie Coiro\./g,
        "Paulina Borsook joins Nerd Reich author and podcaster Gil Durán, a longtime champion of her work, for a conversation moderated by Angie Coiro at Kepler's.",
      ],
      ["an inspiring vision for better, human-centered, equitable technology.", "an inspiring vision for better, human-centered, and equitable technology."],
      ["challenges–and unexpected grace–of caregiving", "challenges—and unexpected grace—of caregiving"],
      [
        "a luminous, emotionally resonant story of a marine researcher grappling with whether ecosystems—and people—can truly be saved, set along the shimmering Santa Cruz coast.",
        "a luminous, emotionally resonant story set along the shimmering Santa Cruz coast. It follows a marine researcher grappling with whether ecosystems—and people—can truly be saved.",
      ],
      ["bestselling author and beloved community member, Abraham Verghese.", "bestselling author and beloved community member Abraham Verghese."],
      [
        "In Deep Unlearning, Timnit Gebru chronicles her journey as a refugee and Black woman in STEM—delivering an inspiring " +
          "vision for better, human-centered, and equitable technology.",
        "In \"Deep Unlearning,\" Timnit Gebru describes her experiences as a refugee and a Black woman in STEM. She shares her vision " +
          "for more equitable technology designed around people's needs.",
      ],
    ],
    blurb: [
      ["Meet Timnit Gebru in conversation with Haben Girma as she discusses her book Deep Unlearning and her path as a refugee in STEM.", "Hear Timnit Gebru talk with Haben Girma about Deep Unlearning and her path as a refugee in STEM."],
      [
        "Hear Michael Mondavi and David Glancy talk through the stories and legacy behind great wine, with a glass or two along the way.",
        "Hear Michael Mondavi and David Glancy share stories about wine and its legacy over a glass or two.",
      ],
      [
        "Hear Basil Baccouche tell the story of Stanford heart transplant pioneer Norman Shumway, in conversation with Alvin E. Roth.",
        "In conversation with Alvin E. Roth, Basil Baccouche tells the story of Stanford heart transplant pioneer Norman Shumway.",
      ],
      [
        "Hear Timnit Gebru talk with Haben Girma about Deep Unlearning and her path as a refugee in STEM.",
        "In conversation with Haben Girma, Timnit Gebru discusses \"Deep Unlearning\" and her experiences as a refugee in STEM.",
      ],
    ],
  },
  "Montalvo Arts Center": {
    title: [
      [/^Charo Have Yourself a Cuchi Little Christmas$/g, "Charo: Have Yourself a Cuchi Little Christmas"],
    ],
    description: [
      ["David Benoit Xmas", ""],
      [/^Charo Christmas$/g, "Charo's holiday show features flamenco guitar, comedy, and dancing."],
      ["OA Susan O'Malley", ""],
      ["RSVP Lowrider Art Showcase", ""],
      ["RSVP Yuletide Marketplace FRI", ""],
      ["The Music of ABBA", ""],
      ["Wreath Making Workshop", ""],
      [/^Wreath Making Workshop (\d{1,2}(?::\d{2})? [AP]M)$/g, "The wreath-making workshop starts at $1."],
    ],
    blurb: [
      [
        "Catch an evening arts program at Montalvo's Saratoga campus, with the title World on a String as the only listed detail.",
        "See World on a String, an evening performance at Montalvo's Saratoga campus.",
      ],
      ["Attend the Yuletide Tea at Montalvo Arts Center on a Sunday, an arts event in Saratoga starting at 11:30 AM.", "Montalvo Arts Center lists Yuletide Tea in Saratoga at 11:30 AM on Sunday."],
      [
        "Hear Hawaiian musicians Keola Beamer and Henry Kapono at the Carriage House Theatre, with Moanalani Beamer.",
        "Hawaiian musicians Keola Beamer and Henry Kapono perform at the Carriage House Theatre. Moanalani Beamer is also on the program.",
      ],
    ],
  },
  "San Jose Jazz": {
    title: [
      ["Hsas Full Ensemble", "HSAS Full Ensemble"],
    ],
    description: [
      ["the group endears audiences with", "the group endears itself to audiences with"],
    ],
    blurb: [
      ["Catch Noah & the", "Watch Noah & the"],
    ],
  },
  "Roaring Camp Railroads": {
    description: [
      [
        /Trains leave at (\d{1,2}:\d{2} and \d{1,2}:\d{2} [AP]M) from in front of the Boardwalk's Merry-Go-Round, and each ticket includes /g,
        "Board in front of the Boardwalk's Merry-Go-Round for departures at $1. Each ticket includes ",
      ],
      [
        "The cars are unheated and trains run rain or shine, so bring a jacket.",
        "Bring a jacket. The cars are unheated, and trains run rain or shine.",
      ],
    ],
    blurb: [
      [
        "Ride a vintage train glowing with lights through Santa Cruz streets, singing carols, drinking hot cider and meeting Santa and his elves.",
        "Ride through the streets of Santa Cruz on a vintage train strung with lights. Sing carols, sip hot cider, and meet Santa and his elves.",
      ],
    ],
  },
  "Santana Row": {
    description: [
      [
        /^([A-Z][a-z]+ \d{1,2}), (\d{4})\. Join us for a joyful Hanukkah Celebration at Santana Row on (\w+), \1(?:st|nd|rd|th) from (\d{1,2}(?::\d{2})? [AP]M)\s*[-–]\s*(\d{1,2}(?::\d{2})? [AP]M) in Park Valencia \(in front of Maggiano's\)\./g,
        "Celebrate Hanukkah at Santana Row on $3, $1, $2, from $4 to $5 in Park Valencia, in front of Maggiano's.",
      ],
      [
        "Enjoy a festive evening featuring a menorah lighting, live music, and family-friendly activities that bring the spirit of the season to life. Come together for light, laughter, and community!",
        "The celebration includes a menorah lighting, live music, and activities for families.",
      ],
      [/^([A-Z][a-z]+ \d{1,2}, \d{4}) (?=The Light the World Giving Machines\b)/g, "$1. "],
      [/(Dates: [A-Z][a-z]+ \d{1,2} [–-] [A-Z][a-z]+ \d{1,2})\s*Location:\s*/g, "$1. Location: "],
      [/(San Jose, CA)\s*(?=Join us for the kickoff\b)/g, "$1. "],
      [
        /^([A-Z][a-z]+ \d{1,2}, \d{4})\. The Light the World Giving Machines are headed to Santana Row!/g,
        "The Light the World Giving Machines arrive at Santana Row on $1.",
      ],
      [
        /These vending machines flip the usual idea: instead of buying something for yourself, you choose a gift like meals, clean water, or medical care, and (\d+%) of your donation goes to local and global charities\./g,
        "Use the vending machines to give gifts such as meals, clean water, or medical care. Local and global charities receive $1 of your donation.",
      ],
      [
        /Bring your family and friends to take part this Christmas season\. Dates: ([A-Z][a-z]+ \d{1,2}) [–-] ([A-Z][a-z]+ \d{1,2})\. Location: Next to Maggiano's at Santana Row,/g,
        "Bring your family and friends this Christmas season. The machines are available from $1 through $2 next to Maggiano's at Santana Row,",
      ],
      [
        /Join us for the kickoff on (\w+day, [A-Z][a-z]+ \d{1,2}) in Park Valencia, next to Maggiano's\./g,
        "The kickoff takes place on $1, in Park Valencia, next to Maggiano's.",
      ],
      [
        /A pre-launch event begins at (\d{1,2}:\d{2} [AP]M), followed by a ribbon cutting at (\d{1,2}:\d{2} [AP]M), co-emceed by Steve Young and Jerry Rice\./g,
        "The pre-launch event begins at $1. Steve Young and Jerry Rice will emcee the ribbon cutting at $2.",
      ],
      ["100 | OCT Cars and Croissants", "100|OCT Cars and Croissants"],
      [
        "December 13, 2026. Join us on Sunday, December 13th from 9 AM-12 PM for the 100|OCT Cars and Croissants on The Row!",
        "On Sunday, December 13, 2026, from 9 AM to noon, visit Santana Row for the 100|OCT car show.",
      ],
      [
        "Whether you're a dedicated car enthusiast or simply looking for a fun morning out, enjoy the opportunity to see incredible vehicles up close, connect with fellow automotive fans, and take in the vibrant atmosphere of Santana Row.",
        "See the cars up close and meet other enthusiasts.",
      ],
      ["This event is free to attend. We look forward to seeing you on the Row!", "This event is free to attend."],
      [
        /Get in the Spirit of The Row sponsored by Lindeza! Join us for the first (\d+) Tuesdays in December from (\d+ PM)-(\d+ PM) leading up to Christmas, for a live holiday show/g,
        "Get in the Spirit of the Row, sponsored by Lindeza! On the first $1 Tuesdays in December, from $2 to $3, enjoy a live holiday show",
      ],
      [
        /Get in the Spirit of the Row, sponsored by Lindeza! On the first (\d+) Tuesdays in December, from (\d+ PM) to (\d+ PM), enjoy a live holiday show featuring local arts and community groups, Snow Showers in Park Valencia, free photos with Santa, balloons, and more\./g,
        "Local arts and community groups perform at this live holiday show on the first $1 Tuesdays in December from $2 to $3. Lindeza sponsors the event, which also includes Snow Showers in Park Valencia, free photos with Santa, and balloons.",
      ],
      [/Spirit of The Row (?:Entertainment Line-Up|entertainment lineup):/g, "Performance lineup:"],
      // Use the performer spelling on Santana Row's event page.
      ["She Nova x Tingna kpop Dance Group", "SheNova x Tingna K-pop Dance Group"],
      // The organizations publish their names at https://www.sjdt.org/ and https://www.aodaifestival.net/.
      ["San Jose Dance Theater", "San Jose Dance Theatre"],
      [/\bAo ?Dai Festival\b/g, "Áo Dài Festival"],
      [/^November (\d{1,2}), (\d{4}) Friday, November \1 is Black Friday, the best shopping day of the year, and Santana Row has exclusive savings for serious shoppers!/g, "Santana Row lists these Black Friday specials for Friday, November $1, $2."],
      [
        /Hoka – Now Open, Spend (\$\d+),? get (\$\d+) off, Spend (\$\d+),? get (\$\d+) off, Spend (\$\d+),? get (\$\d+) off on Black Friday\./g,
        "Hoka is now open. On Black Friday, spend $1 to get $2 off, $3 to get $4 off, or $5 to get $6 off.",
      ],
      [/Open (\d{1,2} AM)-(\d{1,2} PM), available in-store, must be a Hoka member \(free to join\)\./g, "Hoka is open from $1 to $2. The offers are available in-store to Hoka members, and membership is free."],
      [/\bCB2-\s*(?:Up|up) to (\d+%) off in-store\./g, "CB2 offers up to $1 off in-store."],
      [/everything (November \d{1,2}–\d{1,2}), in-stores\./g, "everything in stores $1."],
      [/Yeti – Free Hat With Eligible (\$\d+) Spend\./g, "Yeti offers a free hat with an eligible $1 purchase."],
      [/^([A-Z][a-z]+ \d{1,2}, \d{4}) (?=Makers Market's Local Artist Street Fair\b)/g, "$1. "],
      [
        /^([A-Z][a-z]+ \d{1,2}, \d{4})\. Makers Market's Local Artist Street Fair is returning to Santana Row!/g,
        "Makers Market's Local Artist Street Fair returns to Santana Row on $1.",
      ],
      ["local Artists, Crafters, Designers, and Makers", "local artists, crafters, designers, and makers"],
      ["shopping experience for every second Saturday of every month", "shopping experience on the second Saturday of every month"],
      [/(\b\d+\+) Local Makers Handmade jewelry/g, "$1 local makers offer handmade jewelry"],
      ["plants, and more Great food", "plants, and more. Great food"],
      ["This IS A SIP & Stroll Event!", "This is a sip-and-stroll event!"],
      [/Bring your kids \+ fur babies Enjoy live music by local artists (?:FREE|Free) to attend!/g, "Bring your kids + fur babies. Enjoy live music by local artists. Free to attend!"],
      [/(from \d+\+) Makers\./g, "$1 makers."],
      [
        /We've rounded up the best local artists, crafters, designers, and makers for a truly unforgettable shopping experience( on the second Saturday of every month)? from (\d{1,2}(?::\d{2})? [AP]M)\s*[-–]\s*(\d{1,2}(?::\d{2})? [AP]M)!/g,
        "Browse work by local artists, crafters, designers, and makers$1 from $2 to $3.",
      ],
      ["pet treats/products", "pet treats and products"],
      [
        "Great food + drinks in the surrounding eateries. This is a sip-and-stroll event! Bring your kids + fur babies.",
        "Bring your kids and pets to this sip-and-stroll event. Food and drinks are available at surrounding eateries.",
      ],
      [
        "Free to attend! Shop in store! Stroll into our brick-and-mortar shop (adjacent to the market area) for more American-made jewelry, apparel, body products, home goods and more from",
        "Free to attend. Visit the Makers Market shop next to the fair for American-made jewelry, apparel, body products, home goods, and more from",
      ],
      [/^(November \d{1,2}, \d{4}) Skip the cooking this Thanksgiving\./g, "$1. Skip the cooking this Thanksgiving."],
      ["December 12, 2026 Bring your pet", "December 12, 2026. Bring your pet"],
      [
        /^December 12, 2026\. Bring your pet to Park Valencia in Santana Row for a photo with Santa Claus on Saturday, December 12th from /g,
        "Bring your pet for a photo with Santa Claus at Park Valencia in Santana Row on Saturday, December 12, 2026, from ",
      ],
      [
        /Photos with your pet are a minimum donation of (\$\d+(?:\.\d{2})?)!/g,
        "Photos with your pet require a donation of at least $1.",
      ],
      ["of The Row Line Up to be announced", "of The Row lineup to be announced"],
      ["from 5:00–9:00 pm, for winter evenings", "from 5:00–9:00 pm for winter evenings"],
      [/(Tuesday, December \d{1,2})\s*•\s*/g, "$1: "],
      [/\s*•\s*/g, "; "],
      [/(\w) (Tuesday, December \d{1,2}:)/g, "$1. $2"],
      [/\b(Natalie Ramskov)$/g, "$1."],
      // The organizer's shared description already lists this date in the lineup.
      [
        /^December 8, 2026\.? (Local arts and community groups perform at this live holiday show on the first 3 Tuesdays in December\b)(?=.*\bTuesday, December 8:)/g,
        "$1",
      ],
    ],
    blurb: [
      [
        /Shop booths of local artists, crafters, designers, and makers at Santana Row's street fair, open from (\d{1,2}(?::\d{2})? [AP]M)\./g,
        "Browse booths run by local artists, crafters, designers, and makers at Santana Row's street fair. The fair opens at $1.",
      ],
      [
        /^Join a Hanukkah celebration in Park Valencia at Santana Row, in front of Maggiano's, on a ([A-Z][a-z]+) starting at (\d{1,2}(?::\d{2})? [AP]M)\.$/g,
        "Celebrate Hanukkah at $2 $1 in Park Valencia at Santana Row, in front of Maggiano's.",
      ],
      [
        "See the Light the World Giving Machines at Santana Row, part of the holiday giving display set up for this kickoff.",
        "At Santana Row's holiday kickoff, the Light the World Giving Machines let you fund gifts such as meals, clean water, or medical care.",
      ],
      [
        "Pose with your pet for a photo with Santa Claus at Park Valencia, with proceeds benefiting Humane Society Silicon Valley.",
        "Pose for a photo with your pet and Santa Claus at Park Valencia. Proceeds benefit Humane Society Silicon Valley.",
      ],
      ["Browse booths of local artists, crafters, designers, and makers at the street fair on Santana Row,", "Browse booths run by local artists, crafters, designers, and makers at the Santana Row street fair,"],
      ["Shop Black Friday savings at Santana Row, where the early 7:00 AM start gives you a head start on the stores.", "Shop at Santana Row on Black Friday. The event starts at 7:00 AM."],
      ["Shop Black Friday deals at Santana Row, where the description promises exclusive savings for shoppers starting early in the morning.", "Shop Black Friday deals at Santana Row, including early in-store savings at Hoka."],
      ["Watch a live holiday show of local arts and community groups, stand in Snow Showers at Park Valencia, and get photos with Santa.", "Watch a live holiday show by local arts and community groups, then catch snow showers in Park Valencia and take photos with Santa."],
      ["100 | OCT Cars and Croissants", "100|OCT Cars and Croissants"],
    ],
  },
  "Los Altos Village Association": {
    description: [
      [/\bfrom (\d{1,2}(?::\d{2})?)\s*[-–]\s*(\d{1,2}(?::\d{2})? PM)\b/g, "from $1 to $2"],
      [
        /^Get in the spirit of the season at the annual Downtown Los Altos Holiday Market on State Street, Thursday, December (\d{1,2})(?:st|nd|rd|th)? and again on Thursday, December (\d{1,2})(?:st|nd|rd|th)? (from \d{1,2}(?::\d{2})? to \d{1,2}(?::\d{2})? [AP]M) each day\./g,
        "The annual Downtown Los Altos Holiday Market returns to State Street on two Thursdays, December $1 and $2. It runs $3 each day.",
      ],
      [
        /^Get in the spirit of the season at the final Downtown Los Altos Holiday Market on State Street, Thursday, December (\d{1,2})(?:st|nd|rd|th)? (from \d{1,2}(?::\d{2})? to \d{1,2}(?::\d{2})? [AP]M)\./g,
        "On Thursday, December $1, the final Downtown Los Altos Holiday Market runs $2 on State Street.",
      ],
      ["Join us Friday, October 30th for", "Join us Friday, October 30th, for"],
      [/^Date: Sunday, November 29th, 2026;? Time: 6:00 p\.m\.;? Place: Downtown Los Altos, California\.?(?= |$)/g, "On Sunday, November 29, 2026, the parade starts at 6:00 p.m. in downtown Los Altos, California."],
    ],
    blurb: [
      [
        "Join the Los Altos Village Association at Veterans Community Plaza, at Main and State Streets, for the Holiday Tree Celebration on a Friday evening.",
        "Join the Los Altos Village Association for the Holiday Tree Celebration on Friday evening at Veterans Community Plaza (Main and State Streets).",
      ],
    ],
  },
  "Heritage Theatre": {
    title: [
      [/^Whose Live Anyway\? presented by Martin Media$/g, "Whose Live Anyway? Presented by Martin Media"],
    ],
    description: [
      [
        "With a career that stretches back more than six decades, The Spinners stand among the most successful and beloved vocal groups in R&B history.",
        "The Spinners are an R&B vocal group whose career spans more than six decades.",
      ],
      [
        "The Ultimate Doors has long been celebrated as one of the most authentic and powerful Doors tribute bands in the country.",
        "The Ultimate Doors is a Doors tribute band.",
      ],
      [
        /The legendary Fleetwood Mask, a Tribute to Fleetwood Mac, will perform one night only on ([A-Z][a-z]+ \d{1,2}, \d{4}), taking you back to the early days and later years of Fleetwood Mac!/g,
        "Fleetwood Mask performs for one night only on $1. The tribute spans Fleetwood Mac's early and later years.",
      ],
      [
        "With a vocalist who sang for Steve Perry during his solo career and former members of Great White and The Babys, Journey USA delivers the hits of Journey like no other!",
        "Journey USA performs Journey's hits. The lineup includes former members of Great White and The Babys, along with a vocalist who sang for Steve Perry during Perry's solo career.",
      ],
      [
        /Featuring music from Studio Ghibli's Kiki's Delivery Service and a performance by (\d{4}) International Klein Competition [Ww]inner Julia Schilz\./g,
        'The concert features Julia Schilz, winner of the $1 International Klein Competition. The program also includes music from Studio Ghibli\'s "Kiki\'s Delivery Service."',
      ],
      [/^Second Show Added! (?=The current cast members of the Emmy-nominated TV show Whose Line Is It Anyway\?)/g, "A second show has been added. "],
      [
        "The current cast members of the Emmy-nominated TV show Whose Line Is It Anyway? are proud to present their new improv tour: Whose Live Anyway?",
        'The new improv tour "Whose Live Anyway?" features the current cast of the Emmy-nominated TV show "Whose Line Is It Anyway?"',
      ],
      ["'Trying To Get The Feeling Again'.", "'Trying To Get The Feeling Again.'"],
      [
        /^Featuring (?:Assistant Principal Cello of the Seattle Symphony Nathan Chan|Nathan Chan, Assistant Principal Cello of the Seattle Symphony)\.?$/g,
        "The concert features Nathan Chan, assistant principal cellist of the Seattle Symphony.",
      ],
      // Chris Cagle's birthplace uses the city's own spelling. https://www.cityofderidder.org/
      [/in De ?Ridder, Louisiana,? and raised in/g, "in DeRidder, Louisiana, and raised in"],
      ["never experienced a Winter quite like this!", "never experienced a winter quite like this!"],
      // Organizer's spelling: heritagetheatre.org/events/december-dreamscape-a-video-game-and-film-concert
      [/\bGg Orchestra\b/g, "GG Orchestra"],
    ],
    blurb: [
      [
        "Watch current cast members of the Emmy-nominated TV show Whose Line Is It Anyway? perform their live improv tour at Heritage Theatre.",
        'See current cast members of the Emmy-nominated TV show "Whose Line Is It Anyway?" perform live improv at Heritage Theatre.',
      ],
      [
        "Watch current cast members of the Emmy-nominated TV show Whose Line Is It Anyway? perform live improv on their Whose Live Anyway? tour.",
        'See current cast members of the Emmy-nominated TV show "Whose Line Is It Anyway?" perform live improv on their "Whose Live Anyway?" tour.',
      ],
      ["cast members from Whose Line Is It Anyway improvise scenes built", "cast members from \"Whose Line Is It Anyway?\" improvise scenes built"],
      [/\bGg Orchestra\b/g, "GG Orchestra"],
      [
        "Watch the Academy of Classical Ballet bring a winter-themed production to life on the Heritage Theatre stage.",
        "Watch the Academy of Classical Ballet perform A Winter Wonderland at the Heritage Theatre.",
      ],
      [
        "Watch the Spinners, an R&B vocal group with a career spanning more than six decades, perform at Heritage Theatre.",
        "The Spinners perform at Heritage Theatre. The R&B group's career spans more than six decades.",
      ],
      [
        "Catch the Ultimate Doors, a Doors tribute band, performing at Heritage Theatre on Saturday night.",
        "Hear the Ultimate Doors pay tribute to the Doors at Heritage Theatre on Saturday night.",
      ],
    ],
  },
  "Midpen Open Space": {
    title: [
      [/^Habitat Restoration: French broom$/g, "Habitat Restoration: French Broom"],
      [/^It's The Little Things$/g, "It's the Little Things"],
    ],
    attendanceNote: [
      [
        "All minors under the age of 18 must provide parent/guardian approval (signed Volunteer Agreement and Release of Liability form) " +
          "prior to the project day and be accompanied by a parent/adult for the duration of the volunteer project. Minor children may not be dropped off at a project.",
        "Volunteers under 18 need approval from a parent or guardian. They must submit the signed Volunteer Agreement and Release of Liability form before the project day. " +
          "A parent or another adult must stay with each minor throughout the project. No drop-offs.",
      ],
    ],
    description: [
      ["Join Midpen staff for a fun workday of removing invasive French broom from", "Help Midpen staff remove invasive French broom from"],
      [
        /Join Midpen staff for a trail maintenance workday at ([A-Za-z ]+ Open Space Preserve) on ((?:a section of )?the [A-Za-z ]+ Trail)\./g,
        "Help Midpen staff maintain $2 at $1.",
      ],
      [
        "Join Midpen staff for a trail maintenance workday at Bear Creek Redwoods Open Space Preserve in the north area of the preserve on the Lower Pete Siemens and possibly Toad Hollow Trails.",
        "Help Midpen staff maintain the Lower Pete Siemens Trail in the northern part of Bear Creek Redwoods Open Space Preserve. The crew may also work on the Toad Hollow Trail.",
      ],
      [
        "Join Midpen staff for a trail maintenance workday at Sierra Azul Open Space Preserve on Mt. Umunhum Trail, offering spectacular views and diverse plant life.",
        "Help Midpen staff maintain the Mt. Umunhum Trail at Sierra Azul Open Space Preserve. The trail offers sweeping views and a variety of plant life.",
      ],
      [
        "Join Midpen staff for a fence maintenance workday at Bear Creek Redwoods Open Space Preserve near the horse stables in the north area of the preserve.",
        "Help Midpen staff maintain fencing near the horse stables in the northern part of Bear Creek Redwoods Open Space Preserve.",
      ],
      [
        /Feel refreshed on a late-winter morning stroll with (Docent Naturalists [^.]+) through meadow and creekside habitats to visit the historic Deer Hollow Farm\./g,
        "Join $1 for a late-winter morning stroll through meadows and creekside habitats to historic Deer Hollow Farm.",
      ],
      [
        "on a family-friendly hike looking for one of the most charismatic amphibians calling the Santa Cruz Mountains home: Newts!",
        "on a family-friendly hike in search of newts, some of the most charismatic amphibians in the Santa Cruz Mountains.",
      ],
      [
        /Learn about the importance of watersheds and the rich variety of plants, animals, and other living creatures that depend on them with (Docent Naturalists [^.]+)\./g,
        "$1 explain why watersheds matter and how plants, animals, and other organisms depend on them.",
      ],
      [
        "Hike one of the peninsula's iconic peaks while appreciating the twilight on an evening excursion with Docent Naturalists",
        "Hike one of the Peninsula's iconic peaks at twilight with Docent Naturalists",
      ],
      [
        "Want to connect to the living, breathing world of plants, other animals, water, and fresh air, and disconnect from the world of digital technology?",
        "Take a break from digital devices. Enjoy the fresh air and notice the plants, animals, and water around you.",
      ],
      [
        "Much of the Santa Cruz Mountains is part of a continuous swath of protected, public lands.",
        "A continuous stretch of protected public land covers much of the Santa Cruz Mountains.",
      ],
      ["for a leisurely paced hike at a limited-access area.", "for a leisurely hike in a limited-access area."],
      [
        /^Why "wildcard"\? Because you and other participants will help choose the route together depending on the weather, trail conditions, and how you feel\. Here's one possibility: Will the creek have water\?$/g,
        "Hikers will choose the route together based on the weather, trail conditions, and how the group feels.",
      ],
      [/^Approximately (\d+(?:\.\d+)?) miles\.$/g, "The route covers about $1 miles."],
    ],
    blurb: [
      [
        "Help choose your own route with fellow hikers based on weather and trail conditions at Rancho.",
        "At Rancho, choose a route with fellow hikers based on the weather and trail conditions.",
      ],
      [
        "Work alongside Midpen staff on a trail maintenance workday on the Bear Meadow Trail at Picchetti Ranch Preserve.",
        "Spend the workday with Midpen staff maintaining the Bear Meadow Trail at Picchetti Ranch Preserve.",
      ],
      [
        "Work alongside Midpen staff on a trail maintenance workday along the Lower Pete Siemens Trail, and possibly Toad Hollow, in the preserve's north area.",
        "Help Midpen staff maintain the Lower Pete Siemens Trail in the northern part of the preserve. Work may extend to the Toad Hollow Trail.",
      ],
      [
        "explain how watersheds support plants, animals, and other wildlife.",
        "explain how watersheds support plants, animals, and other forms of life.",
      ],
      [
        "Hike a single loop through grasslands, mixed evergreen forest, and chaparral with a docent naturalist at a limited-access preserve, at a leisurely pace.",
        "Take a leisurely loop hike with a docent naturalist through grasslands, mixed evergreen forest, and chaparral in a limited-access area.",
      ],
      [
        "Help Midpen staff maintain the Mt. Umunhum Trail at Sierra Azul, a workday on a route known for broad views and varied plant life.",
        "Help Midpen staff maintain Sierra Azul's Mt. Umunhum Trail, known for its sweeping views and varied plant life.",
      ],
      ["along the Lower Meadow, Wildcat, and Coyote trails with three Docent Naturalists.", "along the Lower Meadow, Wildcat, and Coyote trails with three docent naturalists."],
      ["with docent naturalists at a limited-access area of Sierra Azul Preserve.", "with docent naturalists in a limited-access area of Sierra Azul Preserve."],
      [/Walk a winter ramble of about (\d+(?:\.\d+)?) miles through Rancho San Antonio Preserve\./g, "Take a winter walk of about $1 miles through Rancho San Antonio Preserve."],
      ["Walk the trails at Monte Bello Preserve on this outdoor outing.", "Walk the trails at Monte Bello Preserve."],
      [
        "Join Midpen staff on a fence maintenance workday near the horse stables in the north area of Bear Creek Redwoods Preserve.",
        "Join Midpen staff to maintain fences near the horse stables in the northern part of Bear Creek Redwoods Preserve.",
      ],
      [
        "Work with Midpen staff on trail maintenance along a section of the Seven Springs Loop Trail at Fremont Older Preserve.",
        "Help Midpen staff maintain a section of the Seven Springs Loop Trail at Fremont Older Preserve.",
      ],
      [
        "Join Midpen staff on a trail maintenance workday along the Wildcat Loop Trail's west leg at Rancho San Antonio.",
        "Help Midpen staff maintain the west leg of the Wildcat Loop Trail at Rancho San Antonio.",
      ],
      [
        "Join Midpen staff for a trail maintenance workday on the Bella Vista Trail at Monte Bello Preserve.",
        "Join Midpen staff to maintain the Bella Vista Trail at Monte Bello Preserve.",
      ],
    ],
  },
  "Gamble Garden": {
    attendanceNote: [
      [
        "When you arrive, stop by one of our two Welcome Tables to check in and get started on the morning's tours and " +
          "activities.",
        "Check in at either welcome table when you arrive for the morning's tours and activities.",
      ],
    ],
    description: [
      [
        "Learn this exciting Japanese technique (Itajime) of folding and dyeing paper inspired by the cheerful springtime colors of the garden.",
        "Draw inspiration from the garden's spring colors as you learn Itajime, a Japanese technique for folding and dyeing paper.",
      ],
      [
        /Step back in time to explore the life of Elizabeth Gamble and her (historic house and gardens|gardens)\./g,
        "Explore Elizabeth Gamble's $1 as you learn about her life.",
      ],
      ["One of Gamble Garden's most beloved traditions, our Holiday Luncheons are", "Among Gamble Garden's most beloved traditions, our Holiday Luncheons are"],
      ["Among Gamble Garden's most beloved traditions, our Holiday Luncheons are the perfect setting to celebrate the holidays.", "Holiday luncheons are a favorite tradition at Gamble Garden."],
      ["Ring in the Holiday Season with a Wreath-Making Workshop at Gamble Garden!", "Ring in the holiday season with a wreath-making workshop at Gamble Garden."],
      [
        /Purchase your tickets to Gamble Garden's popular annual Spring Tour on ([A-Z][a-z]+ \d{1,2})[-–](\d{1,2}, \d{4})\./g,
        "Buy tickets for Gamble Garden's annual Spring Tour, which runs $1–$2.",
      ],
    ],
    blurb: [
      ["Walk the historic house and gardens with a guide sharing the life of Elizabeth Gamble.", "Tour the historic house and gardens and learn about Elizabeth Gamble's life from your guide."],
      ["Taste a Wednesday midday holiday luncheon among Gamble Garden's grounds in Palo Alto.", "Enjoy a Wednesday midday holiday luncheon on Gamble Garden's grounds in Palo Alto."],
      ["a Saturday midday holiday luncheon among the garden grounds.", "a Saturday midday holiday luncheon on the garden grounds."],
      [
        "Join fellow guests at Gamble Garden in Palo Alto for a Saturday midday holiday luncheon on the garden grounds.",
        "On Saturday, join fellow guests for a midday holiday lunch on the grounds of Gamble Garden in Palo Alto.",
      ],
      [
        "Learn to identify common garden weeds and how to manage them before they take over.",
        "Learn how to identify common garden weeds and manage them before they take over.",
      ],
      [
        /Walk through Gamble Garden in Palo Alto and hear how Elizabeth Gamble lived in her historic house, starting at (\d{1,2}:\d{2} [AP]M)\./g,
        "The tour of Gamble Garden in Palo Alto starts at $1. Learn about Elizabeth Gamble's life in her historic home.",
      ],
      [
        "Make your own wearable flower piece in a hands-on floral design class.",
        "In this hands-on floral design class, make an arrangement you can wear.",
      ],
      [
        "Tour Gamble Garden on Sunday morning and learn about the life of Elizabeth Gamble and her gardens.",
        "Learn about Elizabeth Gamble's life on a Sunday morning tour of her gardens.",
      ],
      [
        /^Shop holiday gifts from 30-plus vendors spread through the Gamble House and garden, strung with twinkling lights\.$/g,
        "Shop for holiday gifts from 30-plus vendors in the Gamble House and garden, under a canopy of twinkling lights.",
      ],
      ["Spend a Saturday morning at Gamble Garden, an outdoor visit open to visitors of all ages.", "Spend a Saturday morning outdoors at Gamble Garden. Visitors of all ages are welcome."],
    ],
  },
  "Books Inc": {
    title: [
      [/^Clara Ward: Post Valentines Day Book Celebration$/g, "Clara Ward: Post-Valentine's Day Book Celebration"],
      [/^Barbara Bond MD: The Wrong One Died$/g, "Barbara Bond, MD: The Wrong One Died"],
    ],
    description: [
      [
        "Mike Chen launches The Haunting of Santo Domingo Street in conversation with Yangsze Choo, followed by a reading and audience Q&A.",
        "Mike Chen discusses The Haunting of Santo Domingo Street with Yangsze Choo at the book launch. A reading and an audience Q&A follow.",
      ],
    ],
    blurb: [
      ["her at Books Inc Palo Alto.", "her at Books Inc. Palo Alto."],
      [
        "Hear author Gregg Hurwitz speak about Last Man Standing at Books Inc. in Palo Alto, in the evening.",
        "Join author Gregg Hurwitz for an evening talk about Last Man Standing at Books Inc. in Palo Alto.",
      ],
      [
        "Meet author Barbara Bond MD at Books Inc. Mountain View for an evening event featuring her book The Wrong One Died.",
        "Meet Barbara Bond, MD, at Books Inc. Mountain View for an evening featuring her book The Wrong One Died.",
      ],
      [
        "Hear Mike Chen discuss his San José-set novel The Haunting of Santo Domingo Street with Yangsze Choo.",
        "Hear Mike Chen talk with Yangsze Choo about The Haunting of Santo Domingo Street, his novel set in San José.",
      ],
      [
        "Meet Julia Vee, Ivy Fang, and Jo Wu at Books Inc. Mountain View for an evening event titled Martial Hero.",
        'Join Julia Vee, Ivy Fang, and Jo Wu for "Martial Hero," an evening event at Books Inc. Mountain View.',
      ],
      [
        /^Meet author ([\p{L} .'-]+) at Books Inc\. (Palo Alto|Mountain View|Pruneyard) for an evening event (?:centered on|featuring) (?:her|his) book (Carry My Strength|Death Wish|Last Man Standing|Ugly Dumpling)\.$/gu,
        'Meet $1, author of "$3," during an evening event at Books Inc. $2.',
      ],
      [
        "Meet author Nadia Hashimi at a bookstore event for her book City of Widows.",
        'Meet Nadia Hashimi, author of "City of Widows," at the bookstore.',
      ],
    ],
  },
  "Shoreline Amphitheatre": {
    blurb: [
      ["Catch Dan + Shay", "Watch Dan + Shay"],
    ],
  },
  "SAP Center": {
    description: [
      [/^Sharks Mystery Dumplings Giveaway$/g, "The Sharks will hold a Mystery Dumplings giveaway."],
      [
        /^Sharks x Love Island Tote Bag Giveaway Start the Party Before Puck Drop /g,
        "Sharks x Love Island tote bag giveaway. ",
      ],
      [
        "Your Breakaway Bay Admission Includes: Access to the Breakaway Bay Party Zone Rotating Food Truck (one meal per admission purchased) + one alcoholic beverage (cash bar afterwards).",
        "Breakaway Bay admission includes access to the party zone, one meal from a rotating food truck per admission purchased, and one alcoholic beverage. A cash bar is available afterward.",
      ],
      [
        "Themed Entertainment for two and a half hours before puck drop.",
        "Themed entertainment runs for two and a half hours before puck drop.",
      ],
      [
        /Special Guest Appearances between (\d{1,2}(?::\d{2})?)\s*[-–]\s*(\d{1,2}:\d{2})\./g,
        "Special guests appear from $1 to $2.",
      ],
      [
        "Photo spots and yard games. Special giveaway tote for all attendees.",
        "There are also photo spots and yard games. All attendees receive a giveaway tote.",
      ],
      [
        /This is an external hospitality space Outside of SAP Center [-–] a (?:seperate|separate) Ticketmaster[- ]issued game ticket is needed to attend the game inside(?= Questions\?)/g,
        "Breakaway Bay is outside SAP Center. You'll need a separate Ticketmaster-issued ticket to attend the game inside.",
      ],
    ],
    blurb: [
      [
        "Start at the Breakaway Bay Party Zone pregame gathering before puck drop, with a Sharks x Love Island tote bag giveaway tied to the game.",
        "Head to Breakaway Bay Party Zone before the Sharks game, which features a Sharks x Love Island tote bag giveaway.",
      ],
      ["Catch the Sharks face", "Watch the Sharks face"],
    ],
  },
  "Santa Clara County Library": {
    title: [
      [/^Mixed Media Earrings Craft$/g, "Mixed-Media Earrings Craft"],
      SCCLD_WHY_WE_SLEEP_TITLE_EDIT,
      [/^Baby Storytime \((\d+)[-–](\d+) [Mm]onths\) \+ Stay and Play$/g, "Baby Storytime ($1–$2 Months) + Stay and Play"],
      [/^Toddler Storytime: Stories and Songs for (\d+)[-–](\d+)-Month-Olds$/g, "Toddler Storytime: Stories and Songs (Ages $1–$2 Months)"],
      [/(Book Club for Grades \d+)-(\d+)$/g, "$1–$2"],
      [/^Non-[Ff]iction Book Discussion\b/g, "Nonfiction Book Discussion"],
      [/^Baby Storytime \((\d+) months & younger\)$/g, "Baby Storytime ($1 Months & Younger)"],
      [
        "Finders Keepers: a Tale of Archaeological Plunder and Obsession",
        "Finders Keepers: A Tale of Archaeological Plunder and Obsession",
      ],
      [/^Campbell Library Closes at 5pm for Christmas$/gi, "Campbell Library Closes at 5 p.m. on Christmas Eve"],
      [/^Los Altos Library Closes at 5pm for Christmas Eve$/gi, "Los Altos Library Closes at 5 p.m. on Christmas Eve"],
      [/^Winter Origami for School Age Kids$/g, "Winter Origami for School-Age Kids"],
      [/^Crafter Dark: DIY eco[ -]friendly wrapping paper$/gi, "Crafter Dark: DIY Eco-Friendly Wrapping Paper"],
      [/^Hand Embroidered Cards$/g, "Hand-Embroidered Cards"],
      [/^Lego Club$/g, "LEGO Club"],
      ["Intermediate Mass Black Holes", "Intermediate-Mass Black Holes"],
      ["Children's Literature for Adults Bookclub", "Children's Literature for Adults Book Club"],
      [/^cnps talk #(\d+) The birds, the bees and a magic trait:/gi, "CNPS Talk #$1: The birds, the bees, and a magic trait:"],
      [/^Baby Lapsit for Ages 0 - 18 Months$/g, "Baby Lapsit for Ages 0–18 Months"],
      [/^Back to Bach presents the Berenstain Bears Meet Santa Bear$/g, "Back to Bach Presents The Berenstain Bears Meet Santa Bear"],
      [/^Paint by Stickers for Ages 5 - 12$/g, "Paint by Stickers for Ages 5–12"],
      [/^Preschool Storytime for Ages (\d+)-(\d+)$/g, "Preschool Storytime for Ages $1–$2"],
    ],
    attendanceNote: [
      SCCLD_BABY_SIGN_AGE_EDIT,
      SCCLD_SENSORY_PLAY_AUDIENCE_EDIT,
      SCCLD_CUPERTINO_ESL_MEETING_EDIT,
      SCCLD_WEEKLY_SIGNUP_EDIT,
      SCCLD_TECH_HELP_EDIT,
      ...SCCLD_WORKSHOP_EDITS,
      ...SCCLD_OPEN_MIC_EDITS,
      ...SCCLD_BOOK_DISCUSSION_EDITS,
      [
        /^(?:Please visit|Drop by) the Adult Reference Desk at Saratoga Library to (?:register|sign up for the meeting) and pick up a copy of the book\.$/g,
        "Sign up and pick up a copy at Saratoga Library's Adult Reference Desk.",
      ],
      SCCLD_LOS_ALTOS_STORYTIME_TICKET_EDIT,
      ...SCCLD_NO_REGISTRATION_SPACE_EDITS,
      ["Registration is not required but space is limited.", "Registration is not required, but space is limited."],
      ["KinderReadiness!", "Kinder Readiness!"],
      ["different themes and hands on activities.", "different themes and hands-on activities."],
      [/(For children ages \d+-\d+ and their) parent and caregivers\./g, "$1 parents and caregivers."],
      [/Contact Librarian Charlie Roos to be added to a waitlist for future sessions: charlie\.roos@lib\.sccgov\.org(?=$| [A-Z])/g, "$&."],
      [/Classes are Tuesdays and Thursdays,? (11 a\.m\. to 1 p\.m\.)[;,]? (?=\d{1,2}\/\d{1,2}-\d{1,2}\/\d{1,2}\.)/g, "Classes are Tuesdays and Thursdays, $1, "],
      ["(must have basic conversational skills.)", "(must have basic conversational skills)."],
      ["on a LED candle", "on an LED candle"],
      ["For children 3rd grade to 8th grade.", "For children in 3rd through 8th grade."],
      ["Programs is designed for adults and teens.", "This program is designed for adults and teens."],
      ["This program is for children from grades K-8.", "This program is for children in grades K-8."],
      ["At our book club meeting we will discuss", "At our book club meeting, we will discuss"],
      ["at Woodland Library for check out.", "at Woodland Library to check out."],
      [SCCLD_BOOK_BUGS_DECEMBER_COPY, SCCLD_BOOK_BUGS_DECEMBER_ATTENDANCE],
      ["Join us at the Cupertino Library 3:30-4:30 PM!", "Join us at the Cupertino Library from 3:30 to 4:30 PM!"],
      ["Students in Kindergarten to 8th grade", "Students in kindergarten through 8th grade"],
      SCCLD_LEGO_CLUB_BUILD_EDIT,
      SCCLD_ONLINE_REGISTRATION_EDIT,
      SCCLD_LIMITED_SPACE_EDIT,
      SCCLD_DROP_IN_SPACE_EDIT,
      SCCLD_PORTRAIT_ARRIVAL_EDIT,
      SCCLD_REPAIR_ORDER_EDIT,
      SCCLD_BABY_SIGN_LANGUAGE_EDIT,
      LIBRARY_GRADE_RANGE_EDIT,
    ],
    description: [
      SCCLD_WEEKLY_SIGNUP_EDIT,
      SCCLD_TECH_HELP_EDIT,
      ...SCCLD_WORKSHOP_EDITS,
      [
        "Drop in for an afternoon of coloring for the whole family! Coloring pages with various themes, designs, and levels " +
          "of complexity can be enjoyed by patrons of all ages.",
        "Drop in for an afternoon of family coloring. All ages are welcome. Pages come in a variety of themes, with designs ranging from simple to intricate.",
      ],
      ["Come in to color! All coloring supplies will be provided.", "All coloring supplies are provided."],
      [
        "This captivating performance will fill your eyes with wonder and laughter, creating a magical experience for all ages.",
        "The show is for all ages.",
      ],
      [
        "Whether you're an experienced baker or just looking for a fun activity with friends, this program is a great way to express your creativity, enjoy some holiday cheer, and enjoy a holiday treat.",
        "Enjoy a holiday treat with friends, whether you're an experienced baker or just here to decorate.",
      ],
      [
        /Teens ages (\d+[-–]\d+) are invited to decorate their own festive book or gift bag using markers, stencils, and other creative designs\./g,
        "Teens ages $1 can use markers and stencils to decorate a book bag or gift bag with their own designs.",
      ],
      ["use markers and stencils to decorate a book or gift bag", "use markers and stencils to decorate a book bag or gift bag"],
      [
        /Get into the holiday spirit and create a one-of-a-kind gift bag at Cupertino Library! Teens ages (\d+[-–]\d+) can use markers and stencils to decorate a book bag or gift bag with their own designs\./g,
        "At Cupertino Library, teens ages $1 can use markers and stencils to decorate a book bag or gift bag.",
      ],
      [
        "Whether you're making a personalized bag for a holiday gift or designing something special for yourself, this hands-on " +
          "program is a fun way to express your creativity and celebrate the season. All supplies will be provided while they last.",
        "Make one for yourself or as a holiday gift. All supplies are provided while they last.",
      ],
      [
        "Come share poetry. Come hear poetry. You do not have to be a poet to attend! Presented by Poetry Los Altos.",
        "Share a poem or listen to others read at this open mic presented by Poetry Los Altos. You don't have to be a poet to attend.",
      ],
      ["No registration or sign-up required.", "No registration is required."],
      [
        /Join us on Thursday mornings for Toddler Storytime: Stories and Songs for (\d+)[-–](\d+)-month-olds\. This story time features lots of movement, singing, and action\. Early literacy focus is on very short picture books, with simple flannel board stories, fingerplays, and lots of repetition\./g,
        "On Thursday mornings, toddlers ages $1–$2 months can sing, move, and listen to stories. Very short picture books, simple flannel board stories, fingerplays, and repetition help build early literacy skills.",
      ],
      [
        "This twenty- to twenty-five-minute storytime is geared for very young toddlers who can no longer sit in laps!",
        "This twenty- to twenty-five-minute storytime is for toddlers who are ready to get up and move.",
      ],
      [/Welcome to the Page Turners Book Club for children in grades (\d+)-(\d+)!/g, "The Page Turners Book Club is for children in grades $1–$2."],
      ...SCCLD_BOOK_CREDIT_EDITS,
      [
        /We will meet on (Wednesday, \w+ \d+, \d{4}, from \d+ to \d+ p\.m\.) at the Los Altos Library in the Orchard Room\./g,
        "We'll meet on $1 in the Orchard Room at Los Altos Library.",
      ],
      [
        /Join our book club! The To Be Read Book Club is for anyone in (\d+th), (\d+th) or (\d+th) grade this school year\./g,
        "The To Be Read Book Club is for students in $1, $2, or $3 grade this school year.",
      ],
      [/(on Tuesday, December \d+)(?:st|nd|rd|th)(?=, from \d+ to \d+ p\.m\. in the Orchard Room at Los Altos Library\.)/g, "$1"],
      [
        /Please note: Freedom Readers book club is for children currently in grades (\d+)-(\d+)\./g,
        "Children must currently be in grades $1–$2 to join the Freedom Readers Book Club.",
      ],
      [
        "This storytime series is suitable for children ages 0 to 1 and will feature stories, songs, fingerplays, and more, all to encourage the development of crucial early literacy skills. " +
          "Parents and babies will listen together, learn together, and play together.",
        "Stories, songs, and fingerplays help babies ages 0 to 1 build early literacy skills. Parents and babies listen, learn, and play together.",
      ],
      [
        "Do you love to knit and/or crochet? Join us on Friday afternoons for our knit and crochet circle.",
        "Join the knitting and crochet circle on Friday afternoons.",
      ],
      [
        /The Non-fiction Book Discussion group meets on the second Sunday of each month at (\d+) am\. All meetings are held in Room (\d+[A-Z]?)\. Sponsored by The Friends of the Cupertino Library\./g,
        "The Nonfiction Book Discussion group meets on the second Sunday of each month at $1 AM in Room $2. The meetings are sponsored by The Friends of the Cupertino Library.",
      ],
      ["Our Introduction to Session meets", "The introductory session meets"],
      ["for 12 weeks, and is perfect for players", "for 12 weeks and is perfect for players"],
      ["The library has ear defenders available on player request.", "Players can ask the library for ear defenders."],
      [
        "Join local, sustainable artist Gigi Farmer for this fun craft where participants will create their own earrings! All materials will be provided. Program is designed for adults and teens.",
        "Make your own earrings with Gigi Farmer, a local artist who works sustainably. All materials are provided. The program is designed for adults and teens.",
      ],
      SCCLD_WHY_WE_SLEEP_TITLE_EDIT,
      [
        /Come join us from (\d{1,2}(?::\d{2})?) am to (\d{1,2}(?::\d{2})?) pm in the conference room; there are always extra seats!/g,
        "Stop by the conference room from $1 AM to $2 PM. Extra seats are always available.",
      ],
      [
        "If you would like to find out more about SBN, please join us at one of our meetings or contact us at: ",
        "To learn more about SBN, attend one of the chapter's meetings or email ",
      ],
      [
        "We meet monthly at the Milpitas Police Department Community Room. " +
          "At our meetings we present programs which encourage and inspire members to explore new techniques " +
          "in needlepoint, learn about design, color, texture and perspective, and provide an opportunity " +
          "to network with others who share a passion for needlepoint.",
        "The chapter meets monthly at the Milpitas Police Department Community Room. " +
          "Its programs help members explore new needlepoint techniques, learn about design, color, texture, " +
          "and perspective, and connect with others who share their interest.",
      ],
      [
        "The purpose of the American Needlepoint Guild is for education and cultural development through " +
          "participation in and encouragement of interest in the art of needlepoint, which is defined as " +
          "needlework executed by hand with a threaded needle on a readily counted ground.",
        "The American Needlepoint Guild promotes education and cultural development by encouraging people " +
          "to learn about and practice needlepoint. In needlepoint, you stitch by hand with a threaded needle " +
          "on a material whose threads are easy to count.",
      ],
      [
        "Join us for an hour of fun building with LEGOs! Children will use their creativity and engineering skills to free-build anything they can imagine.",
        "Children can spend an hour using their creativity and engineering skills to build whatever they imagine with LEGO bricks.",
      ],
      [
        /^Open to all adults who love to read and discuss non-fiction(?:al)? literature\./g,
        "Open to all adults who love to read and discuss nonfiction.",
      ],
      [
        "by Matthew Walker, Ph. D. (2017).",
        "by Matthew Walker, Ph.D. (2017).",
      ],
      [
        "the benefits and importance of sleep to our long term well-being is one of the least understood aspects" +
        " of human health.",
        "the role of sleep in our long-term well-being is one of the least understood aspects of human health.",
      ],
      [
        "In Why we sleep, Professor Walker illustrates the vital and beneficial importance of sleep, and how it " +
        "enhances our power to learn, make sound decisions; maintain our physical health, improve our immune " +
        "system and regulate our appetite, even to the extent of making us less vulnerable to cancer The " +
        "Nonfiction Book Discussion",
        "In \"Why We Sleep,\" Professor Walker explains how sleep helps us learn, make sound decisions, maintain " +
        "our physical health, strengthen our immune system, and regulate our appetite. He also describes how " +
        "sleep can make us less vulnerable to cancer. The Nonfiction Book Discussion",
      ],
      [
        "Please note there is no Storytime on: April 17th June 19th.",
        "There is no storytime on April 17 or June 19.",
      ],
      [
        /Our Intermediate Session meets every other week for (\d+) weeks,? and is designed for players who already have experience playing (?:Dn ?D|D&D)\./g,
        "The intermediate session meets every other week for $1 weeks and is for players who already have experience with D&D.",
      ],
      [
        "Please see contact information to register or receive more information on Tween Dungeons and Dragons sessions.",
        "Use the listed contact details to register or ask about Dungeons and Dragons sessions for tweens.",
      ],
      [
        /(?:Our Intermediate Session|The introductory session) meets every other week from (\d{1,2}:\d{2})[-–](\d{1,2}:\d{2}), for ([a-z-]+|\d+) meetings total\./g,
        "The group meets every other week from $1 to $2 for $3 meetings.",
      ],
      [
        /Players must attend our ([A-Z][a-z]+ \d{1,2})(?:st|nd|rd|th)? meeting in order to register, as this is when we will starting a new part of our ongoing campaign\./g,
        "Players must attend the $1 meeting to register. We'll start a new part of the ongoing campaign at that meeting.",
      ],
      [
        /Players must attend our ([A-Z][a-z]+ \d{1,2})(?:st|nd|rd|th)? meeting in order to register, as this is when we will be making our characters\./g,
        "Players must attend the $1 meeting to register. We'll make characters at that meeting.",
      ],
      [
        "Dungeons and Dragons is played in small groups, but may still include noticeable noise such as background music and excited player discussion.",
        "Players meet in small groups. You may still hear noise from background music or excited conversation.",
      ],
      [
        /^([A-Z][a-z]+, [A-Z][a-z]+ \d{1,2}, \d{4}),? (\d{1,2}(?::\d{2})? [AP]M), (Room \d+) (?=The beginning of the year is a natural time)/g,
        "The class meets on $1, at $2 in $3. ",
      ],
      [
        "This class would cover areas such as budgeting and emergency savings",
        "The class covers topics such as budgeting and emergency savings",
      ],
      [
        "Attendees would leave with a practical checklist they can use to evaluate their own financial situation.",
        "Attendees will leave with a checklist to assess their finances.",
      ],
      [
        "presented by Santa Clara County Office of Education and The Reading Program of Santa Clara County Library District.",
        "presented by the Santa Clara County Office of Education and The Reading Program of the Santa Clara County Library District.",
      ],
      [
        "We will be reading seasonal books, and maybe even sing a couple of songs!",
        "We will read seasonal books and may sing a couple of songs.",
      ],
      ["as we countdown to a new year", "as we count down to the new year"],
      [
        "We will have a variety of board games and card games suitable for ages from 6 to adult.",
        "Choose from board games and card games for ages 6 and up.",
      ],
      [
        "Prices at 4-Day Sales are as follows: Books:",
        "During the 4-day sales, books cost",
      ],
      [
        "Our quarterly 4-Day Sales feature a large number of books and media from all genres.",
        "The quarterly 4-day sales offer a wide selection of books and media across genres.",
      ],
      [
        /\bCalling all (\d+)\s*[-–]\s*(\d+) graders to join our Freedom Readers Book Club!/g,
        "Join the Freedom Readers Book Club if you're in grades $1 to $2!",
      ],
      ["Our book club selection this month is, ", "This month's book is "],
      [
        /\bIn-person registration required and opens on ([A-Za-z]+), ([A-Za-z]+ \d+)(?:st|nd|rd|th)? at the children's reference desk\./g,
        "In-person registration is required and opens on $1, $2, at the children's reference desk.",
      ],
      [
        "the total number of participants in your team when you register",
        "the total number of participants on your team when you register",
      ],
      [/\bThis program is intended for children from ages (?=\d+ to \d+\.)/g, "This program is for children ages "],
      [
        "This month our book selection is, Blue Stars Vice Principal Problem By Kekla Magoon and Cynthia Leitich Smith.",
        "This month's pick is 'Blue Stars: Mission One: The Vice Principal Problem' by Kekla Magoon and Cynthia Leitich Smith.",
      ],
      [
        "Please read the book and bring the book with you on the day of book club.",
        "Please read the book before the meeting and bring it with you.",
      ],
      [
        "This month, we will be discussing What Can We Know: A Novel, by Ian McEwan.",
        "This month, the club will discuss 'What Can We Know: A Novel' by Ian McEwan.",
      ],
      [
        "Saratoga Library in collaboration with SR Fine Arts invites you to an Indian Carnatic Music concert",
        "Saratoga Library, in collaboration with SR Fine Arts, invites you to an Indian Carnatic music concert",
      ],
      // SR Fine Arts credits the percussionist as Amit Ranganathan.
      // https://www.youtube.com/watch?v=v2-6U17QQhw
      [
        "The Carnatic vocal concert will be presented by Ashwin Srikant, supported by Vignesh Thyagarajan on Violin, Amit Ranganthan on Mrudangam and A.V. Krishnan on ghatam.",
        "Vocalist Ashwin Srikant will perform with Vignesh Thyagarajan on violin, Amit Ranganathan on mrudangam, and A.V. Krishnan on ghatam.",
      ],
      [
        "This program is for parents and caregivers of children from age zero to grade eight.",
        "This program is for parents and caregivers of children from birth through eighth grade.",
      ],
      [
        "All SCCLD locations will Close at 5:00 PM Thursday, December 24 for Christmas Eve. See regular library hours. The " +
          "Online Library is available 24/7, including holidays and closures.",
        "All Santa Clara County Library District locations close at 5:00 p.m. on Thursday, December 24, for Christmas Eve. " +
          "See regular library hours. The online library is available 24/7, including holidays and closures.",
      ],
      [/Lecture by Dr\. Dana Backman, Astronomy Instructor Mission College, SETI Institute, NASA AAA Program\.?/g, "Dr. Dana Backman (Mission College astronomy instructor, SETI Institute, NASA AAA Program) will give the lecture."],
      [
        "We play mostly more recent hobbyist games, but also classic strategy games such as Catan or Pandemic, and family " +
          "and party games.",
        "Most games are newer hobbyist titles. The lineup also includes classic strategy games such as Catan or Pandemic, " +
          "plus family and party games.",
      ],
      [
        "Take home a personalized and festive keepsake that makes the perfect holiday gift or keepsake for your mantle.",
        "Take home a personalized portrait to give as a holiday gift or display on your mantel.",
      ],
      [
        "Join us at Saratoga Library as we welcome Back to Bach present the live musical storytime of The Berenstain Bears Meet Santa Bear. " +
          "Back to Bach is a group of student leaders who hope to inspire music and arts education to children.",
        'Back to Bach presents a live musical storytime of "The Berenstain Bears Meet Santa Bear" at Saratoga Library. ' +
          "The group is made up of student leaders who aim to inspire children to learn about music and the arts.",
      ],
      [
        "All-ages arts and crafts! Adults, teens, and kids -- join us for an afternoon of relaxed crafting on the third Sunday of the month.",
        "Adults, teens, and children are welcome for a relaxed afternoon of crafting on the third Sunday of the month.",
      ],
      [
        "This craft is self-directed; children must come with their responsible adult crafting-buddy.",
        "This craft is self-directed. Children must come with a responsible adult who will craft with them.",
      ],
      [
        "We'll meet in the Orchard Room unless notified otherwise. It is located towards the back of the children's area. " +
          "Patterns from past workshops and a limited number of circular knitting needles and crochet hooks will be available to borrow. Drop-in, no registration required.",
        "Unless you hear otherwise, we'll meet in the Orchard Room near the back of the children's area. " +
          "Patterns from past workshops and a limited number of circular knitting needles and crochet hooks will be available to borrow. Drop in. No registration is required.",
      ],
      SCCLD_DROP_IN_SPACE_EDIT,
      SCCLD_PORTRAIT_ARRIVAL_EDIT,
      [
        "Looking for a unique way to celebrate the holiday season? Join us for a special program featuring the incredible " +
          "talent of caricaturist David Mejia! Discover the fascinating world of caricature artwork, learn about David's " +
          "creative process, and watch him bring personalities to life with his specialized illustrations. The best part? " +
          "You can step up to the easel and have your own face drawn live on paper!",
        "Watch caricaturist David Mejia at work and learn how he captures each person's personality on paper. You can also " +
          "pose for a caricature.",
      ],
      [
        "The Adult & Teen Crafternoon is moving to the 2nd Saturday of the month just for November and December!",
        "For November and December only, Adult & Teen Crafternoon meets on the 2nd Saturday of the month.",
      ],
      ["December's craft is Felted Snowmen! Come learn the basics of needle felting", "We'll make felted snowmen in December. Learn the basics of needle felting"],
      [
        "You are welcome to drop in at any time, but please note most projects will take over 30 minutes to complete. " +
          "Any demonstrations will take place at the start of the program at 3 PM, though there will be instructions and staff to answer questions at any time.",
        "You can drop in at any time. Most projects take more than 30 minutes. " +
          "If there are demonstrations, they begin at 3 PM. Instructions and staff help are available throughout the program.",
      ],
      // Normalize the library's abbreviation before matching the campaign copy.
      ["For accessibility accommodations (ex. ASL),", "For accessibility accommodations (e.g., ASL),"],
      [
        "We're hosting a campaign! Feel free to drop in and grab a premade character sheet or bring your own! " +
          "Snacks and refreshments provided. For ages 13+. No registration required and walk-ins welcome. " +
          "For accessibility accommodations (e.g., ASL), please fill out the online form at sccld.org/accessibility 7+ days prior to the event.",
        "Drop in for the campaign. Pick up a premade character sheet or bring your own. " +
          "Snacks and refreshments are provided. The campaign is for ages 13 and up. No registration is required. " +
          "For accessibility accommodations such as ASL, submit the form at sccld.org/accessibility at least 7 days before the event.",
      ],
      [
        "Meet other cubers, learn new techniques, and have fun! Hosted by the Milpitas High School Rubik's Cube Club. Snacks and drinks provided. For ages 12+.",
        "The Milpitas High School Rubik's Cube Club hosts this event for ages 12 and up. Meet other cubers and learn new techniques. Snacks and drinks are provided.",
      ],
      [
        "We may not have snow, but we can still play in a wintery way, with a variety of snowy-themed crafts and play activities.",
        "Even without snow, children can try snow-themed crafts and play activities.",
      ],
      [
        "What You'll Learn: The Art of the \"Found\" Object: Learn how to scout your own backyard or junk drawer for unique textures, greenery, and accents that add character to any arrangement. " +
        "Grocery Store Glam: Discover how to deconstruct those affordable supermarket flower bunches and reimagine them into high-end-looking centerpieces. " +
        "Pro-Tips for Longevity: Get the inside scoop on keeping your flora fresh from the first toast to the final slice of pie. Why join us?",
        "Learn to use greenery and other finds from your backyard or junk drawer to add texture and character to arrangements. " +
        "You'll also learn to turn inexpensive supermarket bouquets into elegant centerpieces and keep the flowers fresh throughout a meal.",
      ],
      [
        "mapped galactic magnetic fields, analyzed interstellar chemistry in the Milky Way and star-forming regions.",
        "mapped galactic magnetic fields, and analyzed interstellar chemistry in the Milky Way and star-forming regions.",
      ],
      ["This month's book is The Frozen River, by Ariel Lawhon.", "This month's book is The Frozen River by Ariel Lawhon."],
      [
        /^Families are invited to join us on ([A-Z][a-z]+, [A-Z][a-z]+ \d{1,2}, at \d{1,2}:\d{2} [AP]M) at room (\d+) of the Cupertino Library for a screening of a holiday favorite movie: Home Alone\. Movie run time is (\d+) minutes and is rated PG\./g,
        'Cupertino Library will show "Home Alone" for families on $1 in Room $2. The movie is rated PG and runs $3 minutes.',
      ],
      // Cast credit: https://www.paramount.com/movies/true-grit-2010
      [
        "Friday, December 18, 6:30 PM, Room 201 True Grit (2010) Directors: Ethan Coen & Joel Coen. Cast: Jeff Bridges, Matt Damon, Halee Steinfeld Screenplay written by Ethan and Joel Coen, adapted from the novel True Grit by Charles Portis.",
        "The screening is Friday, December 18, at 6:30 PM in Room 201. Ethan Coen and Joel Coen directed True Grit (2010), starring Jeff Bridges, Matt Damon, and Hailee Steinfeld. The Coens adapted the screenplay from Charles Portis's novel True Grit.",
      ],
      ["inspired the Railway Rollick Play Space", "inspired by the Railway Rollick Play Space"],
      [
        "Sourcewise has been the Area Agency on Aging in Santa Clara County—they help older adults, adults with disabilities, and caregivers",
        "Sourcewise has been the Area Agency on Aging in Santa Clara County. The agency helps older adults, adults with disabilities, and caregivers",
      ],
      [
        "They provide guidance in different languages via over the phone interpretation services, understanding the cultural perspectives that shape how different communities approach aging, disability, and caregiving.",
        "The agency offers guidance in different languages through telephone interpretation and recognizes that communities approach aging, disability, and caregiving in different ways.",
      ],
      ["A hands-on adventure featuring live bug terrariums", "This hands-on adventure features live bug terrariums"],
      [
        "This hands-on adventure features live bug terrariums, stunning terrestrial arthropod displays from across the globe, interactive all-ages activities, and engaging video content.",
        "The museum features live bugs in terrariums, displays of land-dwelling arthropods from around the world, hands-on activities for all ages, and videos.",
      ],
      [
        /Preschool storytime is suitable for children (\d+)[-–](\d+) and their caregivers\./g,
        "Preschool storytime is suitable for children ages $1–$2 and their caregivers.",
      ],
      [
        "This month we are focusing on eco friendly options for wrapping paper.",
        "This month, we're focusing on eco-friendly options for wrapping paper.",
      ],
      [
        "Monday, Tuesday, Wednesday and Thursday from 4 p.m. - 5:30 p.m.",
        "Monday, Tuesday, Wednesday and Thursday from 4 p.m. to 5:30 p.m.",
      ],
      [
        "Tutors are available to help with homework on Monday, Tuesday, Wednesday and Thursday from ",
        "Tutors offer homework help Monday through Thursday from ",
      ],
      [
        "Right now the game is full, but we will occasionally have openings for new players.",
        "The game is currently full, but spots for new players occasionally open up.",
      ],
      [
        "on the third Wednesday morning at 11 AM, and the third Thursday evening at 7 PM.",
        "on the third Wednesday at 11 AM and the third Thursday at 7 PM.",
      ],
      [
        "on Wednesday and Thursday from 3:30 p.m. - 4:30 p.m.",
        "on Wednesday and Thursday from 3:30 p.m. to 4:30 p.m.",
      ],
      [
        "every Tuesday and Thursday from 4:30 p.m. - 6:00 p.m.",
        "every Tuesday and Thursday from 4:30 p.m. to 6:00 p.m.",
      ],
      [
        "a friendly dog or cat -- your very own furry audience!",
        "a friendly dog or cat — your very own furry audience!",
      ],
      SCCLD_BABY_SIGN_AGE_EDIT,
      [
        /By the end of the program, attendees will be able to: Differentiate between library collections and identify which collections are best for their child\. Leverage printed and digital reader's advisory aids to find items for their children\. Search for items in the catalog and use search facets to narrow results\./gi,
        "By the end of the program, attendees will be able to tell the collections apart and choose the best ones for their children, " +
          "use print and digital readers' advisory tools to find materials, and narrow catalog searches with filters.",
      ],
      SCCLD_READERS_ADVISORY_EDIT,
      ["If you have specific questions you would like answered during the program please email", "If you have specific questions you'd like answered during the program, please email"],
      ["Join the Children's Librarians for a fun, interactive", "Join the children's librarians for a fun, interactive"],
      SCCLD_BABY_SIGN_LANGUAGE_EDIT,
      [
        "Mattie Ross knows that as a teenaged girl in the 1870's, she'll need help finding Tom Chaney, her late father's murderer. Especially since Chaney is a member of a notorious outlaw gang.",
        "As a teenager in the 1870s, Mattie Ross needs help finding her father's murderer, Tom Chaney, who belongs to a notorious outlaw gang.",
      ],
      [
        'She hires the washed up Marshall Rueben T. "Rooster" Cogburn, believing he has the true grit necessary for the dangerous job, and that his reputation for violence is an asset in the circumstances.',
        'She hires the washed-up marshal Rueben T. "Rooster" Cogburn, believing he has the true grit for the dangerous job and that his reputation for violence will help.',
      ],
      // The NEA reader guide gives the character’s name as Reuben J. "Rooster" Cogburn.
      // https://www.arts.gov/initiatives/nea-big-read/true-grit
      ['Rueben T. "Rooster" Cogburn', 'Reuben J. "Rooster" Cogburn'],
      [
        'A Texas ranger joins forces with them since he\'s also seeking Chaney for a previous murder and he\'s intent on bringing him back to Texas to earn the "dead or alive" reward.',
        'A Texas Ranger joins them. He also wants to bring Chaney back to Texas for an earlier murder and collect the "dead or alive" reward.',
      ],
      [
        "At the meeting, we will discuss the book and participate in an activity related to the book.",
        "We'll discuss the book and do a related activity at the meeting.",
      ],
      ["during Winter Reading program, from", "during the Winter Reading program, from"],
      ["Prize pick up is", "Prize pickup is"],
      [
        "Babies, 12 months and younger, join us for fun, interactive nursery rhymes, fingerplays, action rhymes and songs!",
        "Babies ages 12 months and younger can enjoy interactive nursery rhymes, fingerplays, action rhymes, and songs.",
      ],
      [
        "We'll have some drinks and snacks to keep you fueled during the last days of finals. While supplies last. For high schoolers only.",
        "The library will offer drinks and snacks during the last days of finals, while supplies last. The study space is for high schoolers only.",
      ],
      ...SCCLD_OPEN_MIC_EDITS,
      ["Looking for community resources or not sure where to start?", "Need help finding community resources?"],
      [
        "Please only reserve spots for the children participating (not adults) and provide the child's name in the registration with parents' email information.",
        "Reserve spots only for children who will participate. When you register, provide each child's name and a parent's email address.",
      ],
      [/\bfrom (\d{1,2}(?::\d{2})?) pm – (\d{1,2}(?::\d{2})?) pm\b/g, "from $1 to $2 p.m."],
      [
        /Calling all non-walking babies ages (\d+-\d+) months for a special storytime featuring American Sign Language along with songs and stories and fun!/g,
        "Non-walking babies ages $1 months can join a storytime with American Sign Language, songs, and stories.",
      ],
      [
        "After storytime please stay or join us to play with age-appropriate toys! Enjoy this socialization for babies and their grownups.",
        "Stay after storytime or join us for playtime with age-appropriate toys. Babies and their grownups can meet other families.",
      ],
      [
        'Join us at Saratoga Library for "The North Pole Review," sharing the perfect way to get into the holiday spirit.',
        'Celebrate the holidays at Saratoga Library with "The North Pole Review."',
      ],
      [
        "Learn how to help your child improve sentences and how to expand their idea development when writing.",
        "Learn how to help your child write clearer sentences and develop their ideas.",
      ],
      [/ Sensory Notes: - Sound: /g, " "],
      [/ - (?:Visuals|Texture): /g, " "],
      SCCLD_ONLINE_REGISTRATION_EDIT,
      SCCLD_LOS_ALTOS_STORYTIME_TICKET_EDIT,
      ["As white local conspirators", "As local white conspirators"],
      [
        /Free snacks will be provided while supplies last\. We hope you'll join us for an afternoon of great films and community! Vehicle parking may be limited\. For accessibility accommodations \((?:e\.g\.,|ex\.) ASL\), please fill out the online form at sccld\.org\/accessibility (\d+)\+ days prior to the event\./g,
        "Free snacks are available while supplies last. Parking may be limited. To request accessibility accommodations such as ASL interpretation, submit the form at sccld.org/accessibility at least $1 days before the screening.",
      ],
      [
        "We invite all non-walking babies (ages 0-1) and their amazing caregivers to jump into an interactive 20 minutes of catchy songs & silly rhymes; gentle movement & baby sign language; and short books perfect for little eyes.",
        "Non-walking babies (ages 0-1) and their caregivers can join a 20-minute program with catchy songs, silly rhymes, gentle movement, baby sign language, and short books.",
      ],
      [
        "When: Wednesdays, 1:00 PM – 2:00 PM; Where: Los Altos Library, Orchard Room.",
        "The program runs Wednesdays from 1:00 PM to 2:00 PM in the Orchard Room at Los Altos Library.",
      ],
      [
        /Baby Bouncers Lapsit \(for non-walking babies\) up to (\d+) months old\./g,
        "Baby Bouncers Lapsit (for non-walking babies up to $1 months old).",
      ],
      [
        /The Baby Bouncers Lapsit program is a short (\d+)- to (\d+)-minute program\./g,
        "Baby Bouncers Lapsit lasts $1 to $2 minutes.",
      ],
      [
        /Calling all littles ages (\d+[-–]\d+) years old!/g,
        "Calling all children ages $1!",
      ],
      [
        "We'll have three different stations to practice and learn more about fine motor skills.",
        "Children can practice and learn about fine motor skills at three stations.",
      ],
      [
        /Level Up Readers is a TK - (\d+(?:st|nd|rd|th)) grade drop-in space where your child can read to a volunteer for (\d+) minutes\./g,
        "Level Up Readers is a drop-in program for children in transitional kindergarten through $1 grade. Your child can read to a volunteer for $2 minutes.",
      ],
      [
        /Join us every Wednesday from (\d{1,2}(?::\d{2})?)p-(\d{1,2}(?::\d{2})?)p!/g,
        "Join us every Wednesday from $1 to $2 p.m.",
      ],
      [
        /This (\d+)-(\d+)-minute storytime is suitable for babies ages (\d+) – (\d+) months \(pre-walkers\) and their caregivers to learn and play together\./g,
        "During this $1- to $2-minute storytime, babies ages $3 to $4 months who aren't yet walking can learn and play with their caregivers.",
      ],
      ["the mystery of his host's murder, instead.", "the mystery of his host's murder instead."],
      [
        /Kids (\d+) years and older, apply your building skills and imaginations to have fun with LEGOs! Kids younger than (\d+) years, come enjoy our Duplos \(larger version of standard LEGOs\)\./gi,
        "Kids ages $1 and up can build with LEGO bricks. Kids younger than $2 can build with larger DUPLO bricks.",
      ],
      [
        "Parents, grandparents and caregivers of children younger than ten years of age need to stay in the room with their kid(s).",
        "Parents, grandparents, and caregivers of children under ten must stay in the room with them.",
      ],
      [
        "This story time features lots of movement, singing, and action and is geared for very young toddlers who can no longer sit in laps!",
        "This storytime features singing and movement for very young toddlers who are ready to get up and move.",
      ],
      ["can build with larger Duplo bricks.", "can build with larger DUPLO bricks."],
      // The publisher spells the Stargirl author's name Spinelli.
      ["Stargirl by Jerry Spinellli", "Stargirl by Jerry Spinelli"],
      [
        "at the Los Altos Library Orchard Room, If you can attend this meeting, register online",
        "in the Orchard Room at Los Altos Library. If you can attend, register online",
      ],
      ["Drop in anytime 6-8 PM to play.", "Drop in anytime from 6 to 8 p.m. to play."],
      [
        /We will meet on Monday,? December 14th at 3:30 PM in the Program Room\.( If you can attend this meeting, register online and pick up your copy of the book at the Children's Reference Desk\.)? Please read the book before our meeting\. At the meeting we will discuss the book and do a (?:Lego|LEGO) building activity\./g,
        "We'll meet on Monday, December 14, at 3:30 PM in the Program Room.$1 Please read the book before the meeting. We'll discuss it and build with LEGO bricks.",
      ],
      ["build up your self-confidence reading to a patient and furry listener.", "build confidence by reading to a patient, furry listener."],
      ["in person at the Children's Reference Desk, and may register", "in person at the Children's Reference Desk and may register"],
      [
        "Come practice meditation for 20 minutes and ask questions for 10 minutes with instructor Manisha.",
        "Meditate with instructor Manisha for 20 minutes, then ask questions for 10 minutes.",
      ],
      [
        "To learn more about the Community Resource Navigator program and explore services available at our other libraries, visit: Community Resource Navigators | Santa Clara County Library District",
        "The Santa Clara County Library District's Community Resource Navigators page explains the program and lists services at other libraries.",
      ],
      ["All major Credit Cards", "All major credit cards"],
      [
        "We accept the following forms of payment: Cash & Checks; All major credit cards; Apple Pay & Google Pay; Contactless payment available.",
        "The sale accepts cash, checks, all major credit cards, Apple Pay, and Google Pay. Contactless payments are available.",
      ],
      [
        "Thursday, December 3 is members-only night. Doors open from 5:00 PM until 8:00 PM.",
        "The members-only preview is Thursday, December 3, from 5:00 PM to 8:00 PM.",
      ],
      [
        "Friday, December 4 is open to the public. Doors open from 10:00 AM until 5:00 PM. Saturday, December 5 is open to the public. Doors open from 10:00 AM until 5:00 PM.",
        "The public sale runs Friday, December 4, from 10:00 AM to 5:00 PM and Saturday, December 5, from 10:00 AM to 5:00 PM.",
      ],
      [
        "Sunday, December 6 is open to the public and is bargain day. Doors open from 10:00 AM until 4:00 PM.",
        "Bargain Day is Sunday, December 6. The sale is open to the public from 10:00 AM to 4:00 PM.",
      ],
      [
        /Join us for the movie - "The Adventures of Tintin" (\d{4}) · (\S+) · (\d+h \d+m) Director - Steven Spielberg Featuring the voices of/g,
        '"The Adventures of Tintin" ($1, $2, $3) was directed by Steven Spielberg and features the voices of',
      ],
      [
        "Jamie Bell,(Tintin) Andy Serkis (Captain Haddock) and Daniel Craig (Sakharine).",
        "Jamie Bell (Tintin), Andy Serkis (Captain Haddock), and Daniel Craig (Sakharine).",
      ],
      [
        "for an afternoon of action, adventure and comedy in this motion capture version of the well-known Tintin series by Herge.",
        "for an afternoon of action, adventure, and comedy in this motion-capture adaptation of Hergé's Tintin series.",
      ],
      [
        "Find out on Sunday, December 13th for an afternoon of action, adventure, and comedy in this motion-capture adaptation of Hergé's Tintin series.",
        "Find out on Sunday, December 13, at an afternoon screening of this motion-capture adaptation of Hergé's Tintin series, which blends action, adventure, and comedy.",
      ],
      ["early walkers, 1s, and 2s in the Orchard Room", "early walkers and 1- and 2-year-olds in the Orchard Room"],
      [
        "A small number of strollers may be parked outside the Children's Room; no strollers in storytime, please.",
        "Space to park strollers outside the Children's Room is limited. Please leave strollers outside during storytime.",
      ],
      ["on Mondays and Wednesdays from 4 p.m. - 5:30 p.m.", "on Mondays and Wednesdays from 4 to 5:30 p.m."],
      [
        "Please note: As a parent or caregiver, please stay near the Conference Room while your child participates in the program.",
        "Parents and caregivers should stay near the Conference Room while their children participate.",
      ],
      ["Perfect for children 0-5 and their families.", "This storytime is for children ages 0 to 5 and their families."],
      ["Room is open during library open hours.", "The room is open during regular library hours."],
      [
        "In December the Cupertino Library Non-Fiction book discussion will talk about Finders Keepers: a Tale of Archaeological Plunder and Obsession by Craig Childs. (2010)",
        "In December, the Cupertino Library's nonfiction book group will discuss Craig Childs' 2010 book Finders Keepers: A Tale of Archaeological Plunder and Obsession.",
      ],
      [
        "ancient artifacts from the American Southwest. Artifacts that could hold the keys to answering questions about the people who made and used them.",
        "ancient artifacts from the American Southwest that could help answer questions about the people who made and used them.",
      ],
      [
        "From lonely archeological digs in the deserts of Arizona and New Mexico, to high end art galleries and museums in New York and Boston, Childs had to not only protect the artifacts themselves, but to also himself from ruthless art smugglers, risking his life and freedom multiple times.",
        "From archaeological digs in the deserts of Arizona and New Mexico to high-end art galleries and museums in New York and Boston, Childs had to protect the artifacts and himself from ruthless art smugglers, risking his life and freedom multiple times.",
      ],
      [
        "Childs' book also brings up the difficult questions about who the past, and its archaeological finds truly belong to.",
        "Childs' book also asks who owns the past and its archaeological finds.",
      ],
      [
        "But someone who steals a precious relic from a museum collection because they believe it is sacred and rightfully belongs back where it was found is called a thief, which one of them is actually in the wrong?",
        "Someone who takes a precious relic from a museum because they believe it is sacred and belongs where it was found is called a thief. Which one is in the wrong?",
      ],
      ["a simple snowman for beginner's", "a simple snowman for beginners"],
      ["Early literacy focus is on picture books, flannel board stories and fingerplays and an early introduction to group dynamics and socialization.", "Picture books, flannel board stories, and fingerplays help children build early literacy skills and get used to learning in a group."],
      ["festive winter stories, songs, rhymes and dances, all to encourage the development of crucial early literacy skills.", "festive winter stories, songs, rhymes, and dances to help children build early literacy skills."],
      ["thrillers, audio books, DVDs, CDs, and a variety of 'how to' books.", "thrillers, audiobooks, DVDs, CDs, and a variety of how-to books."],
      [/Sign up to hear about more upcoming Book Sales at the Friends of the Campbell Library's website: Sales - Friends of the Campbell Library$/g, "Sign up for book sale updates on the Friends of the Campbell Library website."],
      ["Paddington 2 is a sure-footed, sweet-natured family comedy which isn't set at Christmas, but which glows with so much warmth and fun that it's become a staple of festive viewing for families and the young at heart.", "Paddington 2 has become a holiday favorite for families and the young at heart, even though the comedy isn't set at Christmas."],
      ["decorate sweet-smelling cinnamon ornament", "decorate a sweet-smelling cinnamon ornament"],
      [
        /\bWhen: (Friday, December \d+(?:st|nd|rd|th)?) Time: ([^;]+); Where: Los Altos Library – Orchard Room Who: Kids aged (\d+ to \d+) and their families (?=No registration required)/g,
        "$1, $2, in the Orchard Room at Los Altos Library. Open to kids ages $3 and their families. ",
      ],
      ["Cupertino Library Knit Alongs continue in", "Cupertino Library's Knit-Alongs continue in"],
      [
        "Starting Time: 2:30 pm; Ending Time: 4:00 pm; Check with Cupertino Library for the meeting room.",
        "The group meets from 2:30 PM to 4:00 PM. Check with Cupertino Library for the meeting room.",
      ],
      [
        /^Starting Time: (\d{1,2}:\d{2}) pm; Ending Time: (\d{1,2}:\d{2}) pm; (Community Room \d+[A-Z]?)\. On the first Friday of each month we will meet in (Room \d+[A-Z]?)\./gi,
        "The group meets from $1 PM to $2 PM in $3. On the first Friday of each month, it meets in $4.",
      ],
      ...SCCLD_BOOK_DISCUSSION_EDITS,
      [
        "A Sheriff's Deputy will read books and share safety tips. Please arrive on time and seating is limited.",
        "A sheriff's deputy will read books and share safety tips. Please arrive on time. Seating is limited.",
      ],
      ["Local Maker and textile artist", "Local maker and textile artist"],
      ["Step-by-step by guidance", "Step-by-step guidance"],
      ["Hosted by Thomas Célérier - Cupertino Poet Laureate All are welcome.", "Cupertino Poet Laureate Thomas Célérier hosts the event. All are welcome."],
      [/^(Tuesday, December \d{1,2}), (\d{1,2} [AP]M) (Room \d+) Bel Canto Flutes is an all flute ensemble/g, "The concert is on $1 at $2 in $3. Bel Canto Flutes is an all-flute ensemble"],
      ["the beauty and flexibility of the flute performing repertoire", "the beauty and flexibility of the flute with repertoire"],
      ["antidotes about the music, composers and origins", "anecdotes about the music, its composers, and its origins"],
      [
        "Bel Canto Flutes is an all-flute ensemble featuring flutes of all shapes and sizes. " +
          "Bel Canto Flutes enjoys showing off the beauty and flexibility of the flute with repertoire that spans the ages and genres. " +
          "Our program for you will feature melodies both familiar and new with anecdotes about the music, its composers, and its origins. " +
          "Come join us as we share our joy of music making with you.",
        "Bel Canto Flutes plays familiar and new melodies from different eras and genres on flutes of many shapes and sizes. " +
          "The musicians share stories about the music, its composers, and its origins.",
      ],
      ["Adults join us for our Children's Literature for Adults Book Club to discuss, reminisce, or discover for the first time a beloved children's classic.", "Join our Children's Literature for Adults Book Club to discuss a beloved children's classic, revisit an old favorite, or discover it for the first time."],
      ["Children's Reference Desk where we will have a copy of the book available. Adults only please.", "Children's Reference Desk, where a copy of the book will be available. Adults only, please."],
      ["email us atask@sccl.org", "email us at ask@sccl.org"],
      [
        "Ready for some friendly competition? Bring your friends and family for a fun game of Bingo and the chance to win awesome book prizes! We will be running multiple rounds, so you can drop in and play anytime. Don't miss your chance to shout \"Bingo!\" and take home a new favorite book.",
        "Bring friends and family to play bingo for a chance to win books. Drop in anytime to join one of several rounds.",
      ],
      ["Make fake snow! With support from Lynbrook High Wi STEM, use simple science to make fake snow.", "Use simple science to make fake snow with support from Lynbrook High WiSTEM."],
      ["Come Join us this holiday season and create a Christmas Tree with Popsicle Sticks!", "Come join us this holiday season and create a Christmas tree with Popsicle sticks!"],
      ["For Kids ages", "For kids ages"],
      ["This is not a drop off program, caregivers must stay with their children at all times.", "This is not a drop-off program; caregivers must stay with their children at all times."],
      ["Stories and Songs for 1-2-year-olds.", "Stories and songs for ages 1 to 2."],
      ["Join Uc Master Gardeners", "Join UC Master Gardeners"],
      ...SCCLD_NO_REGISTRATION_SPACE_EDITS,
      [/\(e\.g\.,? (?:a )?computer, reference materials, notebook\)/g, "(e.g., a computer, reference materials, or a notebook)"],
      ["Sessions at 10 a.m.-noon on the 2nd and 4th Fridays of most months September through June.", "Sessions run from 10 a.m. to noon on the 2nd and 4th Fridays of most months, September through June."],
      ["Do you have...... a stuffed animal with the stuffing leaking out?... a shirt with a missing button?... a hole you want to patch?... a stain you want to cover up?", "Do you have a stuffed animal with the stuffing leaking out, a shirt with a missing button, a hole you want to patch, or a stain you want to cover up?"],
      ["Komi Can't Communicate Available as a: Book and e Book (Libby)", "Komi Can't Communicate. Available as a book and e-book (Libby)."],
      ["bring your own items to mend, project to work on, or practice basic stitches with our fabric scraps!", "bring your own items to mend or a project to work on, or practice basic stitches with our fabric scraps!"],
      [
        "Bring it to the Mend with Friends mending club and let's fix it together! If you are curious about sewing, we can also introduce beginners to some basic hand-sewing stitches.",
        "Bring it to Mend with Friends and we'll help you fix it. Beginners can learn basic hand stitches.",
      ],
      [
        "; bring your own items to mend or a project to work on, or practice basic stitches with our fabric scraps!",
        ". Bring an item to mend or a sewing project of your own. You can also practice on our fabric scraps.",
      ],
      [
        "Limited mending supplies for hand sewing and casual instruction are available, but bringing your own favorite tools, extra buttons, fabric scraps, or experience to share is always appreciated.",
        "We offer informal instruction and have limited hand-sewing supplies. You're welcome to bring your favorite tools, extra buttons, or fabric scraps and share what you know.",
      ],
      [
        "Children are welcome to accompany their caregiver and learn alongside them.",
        "Children are welcome to attend and learn with their caregivers.",
      ],
      ["Hercule Poirot's Christmas by Agatha Christie (1938) A family reunion", "Hercule Poirot's Christmas by Agatha Christie (1938). A family reunion"],
      ["CDs: (music and software) ", "CDs (music and software): "],
      ["Audio books, DVDs, VCDs and Blu Ray discs", "Audiobooks, DVDs, VCDs and Blu-ray discs"],
      ["Other Ongoing Friends of the Milpitas Library Sales The Book Nook We have", "Other ongoing Friends of the Milpitas Library sales include the Book Nook. We have"],
      ["Amazon Sales We have", "Amazon sales: We have"],
      ["Ebay Sales View our current listings on Ebay.", "eBay sales: View our current listings on eBay."],
      ["different themes and hands on activities.", "different themes and hands-on activities."],
      ["Join us as we discuss how a specific part of AI that is currently all over the news: AI enabled scam and fraud.", "Join us as we discuss a specific part of AI that is currently all over the news: AI-enabled scams and fraud."],
      ["How is AI enabling scam and fraud?", "How is AI enabling scams and fraud?"],
      ['tear off the mask and protect her family".', 'tear off the mask and protect her family."'],
      [/\b(Drop by the Cupertino Library Children's Room) starting at (\d{1,2}:\d{2} [ap]\.m\.) until (\d{1,2}:\d{2} [ap]\.m\.)/g, "$1 from $2 to $3"],
      [/\bThe film carries an? R rating\./gi, "The film is rated R."],
      ["No Registration is required.", "No registration is required."],
      ["strong smells of glue, and the sound of fans", "strong smells of glue and the sound of fans"],
      ["If you are just here for the vibes there is no need to register!", "If you are just here for the vibes, there is no need to register!"],
      [". *We will be holding ongoing weekly meetings", ". We will be holding ongoing weekly meetings"],
      SCCLD_CUPERTINO_ESL_MEETING_EDIT,
      [". *We can supply some knitting and crochet supplies,", ". We can supply some knitting and crochet supplies,"],
      [
        "We can supply some knitting and crochet supplies, but everyone is encouraged to bring their own knitting needles, crochet hooks and yarn.",
        "Some knitting and crochet supplies are available. Please bring your own knitting needles, crochet hooks, and yarn if you can.",
      ],
      ["For Kindergarten through", "For kindergarten through"],
      [/\bEach (\d+) minute session\b/g, "Each $1-minute session"],
      [
        "Children can buddy up with a furry friend and read one on one from a favorite book. " +
          "For kindergarten through 5th grade. " +
          "Each 20-minute session is with a specially trained therapy dog and volunteer. " +
          "Reading session time may be shortened if needed to accommodate demand.",
        "Children in kindergarten through 5th grade can read aloud from a favorite book to a specially trained therapy dog and a volunteer. " +
          "Sessions last 20 minutes and may be shortened if demand is high.",
      ],
      [/\b(\d+) teams (\d+) people each,/g, "$1 teams of $2 people each,"],
      [/\b(at the \d+) hour mark,/g, "$1-hour mark,"],
      ["the one with fewest remaining loose pieces.", "the one with the fewest remaining loose pieces."],
      [/\b(Ages \d+\+); For puzzle swap,/g, "$1. For the puzzle swap,"],
      [/\bOnline Registration required, starting (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) (January|February|March|April|May|June|July|August|September|October|November|December)\b/g, "Online registration is required, starting $1, $2"],
      ["This event is Sponsored by", "This event is sponsored by"],
      ["UV resin. **.", "UV resin."],
      ["Lego building", "LEGO building"],
      [/\bfourth to sixth graders\b/g, "fourth- to sixth-graders"],
      [/\bLegos\b/g, "LEGOs"],
      ["Bay area musicians", "Bay Area musicians"],
      [/\bChildren in Grades (?=K to \d)/g, "Children in grades "],
      ["celebrate Fall with us by making fall inspired crafts", "celebrate fall with us by making fall-inspired crafts"],
      // The schedule separator below expects colon clocks. Normalize the
      // publisher's dot notation first so one refresh repairs both issues.
      [/\b(1[0-2]|[1-9])\.([0-5]\d)(?= [AP]M\b)/gi, "$1:$2"],
      [/(\bKathak Dance by [\p{L}.' -]+?)(?= \d{1,2}:\d{2} [AP]M -)/gu, "$1;"],
      ["Geodes are beautiful and diverse as the areas", "Geodes are as beautiful and diverse as the areas"],
      ["Silicon Valley Gem and Mineral Society Veteran, Steve May will", "Silicon Valley Gem and Mineral Society veteran Steve May will"],
      ["The Seed Keeper b y Diane Wilson.", "The Seed Keeper by Diane Wilson."],
      [/Classes are Tuesdays and Thursdays,? (11 a\.m\. to 1 p\.m\.)[;,]? (?=\d{1,2}\/\d{1,2}-\d{1,2}\/\d{1,2}\.)/g, "Classes are Tuesdays and Thursdays, $1, "],
      ["We will meet on Monday November", "We will meet on Monday, November"],
      ["As a parent or caregiver, it is mandatory to stay", "As a parent or caregiver, you must stay"],
      ["The early literacy focus is on longer picture books and flannel board stories and other storytelling activities and fingerplays.", "The early literacy focus is on longer picture books, flannel board stories, other storytelling activities, and fingerplays."],
      [
        "This thirty-minute story time is geared for preschoolers ages 3, 4, and 5. " +
          "The early literacy focus is on longer picture books, flannel board stories, other storytelling activities, and fingerplays.",
        "This thirty-minute storytime helps preschoolers ages 3, 4, and 5 build early literacy skills through longer picture books, flannel board stories, fingerplays, and other storytelling activities.",
      ],
      [
        /Let's play with stickers! Drop in between (\d+:\d+) pm and (\d+:\d+) pm to create a picture using stickers\./g,
        "Drop in between $1 PM and $2 PM to make a picture with stickers.",
      ],
      [
        /Join us for Noon Year's Eve, where we'll count down to the new year - at noon, instead of midnight\. We'll kick off our celebration at (\d+:\d+) am, with fun kid-friendly crafts \(designed for kids ages (\d+)-(\d+)\) and plenty of dance music\. Then, just before noon, we'll start our countdown to (\d+), and finish with a celebratory balloon drop\./g,
        "Noon Year's Eve starts at $1 AM with dance music and crafts for children ages $2–$3. Just before noon, we'll count down to $4 and finish with a balloon drop.",
      ],
      [
        /This family program is designed for those with kids ages (\d+)-(\d+)\. This program is free, with limited capacity\./g,
        "This free program is designed for families with children ages $1–$2. Space is limited.",
      ],
      [
        /A monthly discussion of the best in mystery fiction\. Please join us on the first Wednesday of each month at (\d+:\d+) am\./g,
        "Discuss mystery novels on the first Wednesday of each month at $1 AM.",
      ],
      ["A Beautiful Blue Death, by Charles Finch.", "A Beautiful Blue Death by Charles Finch."],
      ["In November the Cupertino Library Adult Book Discussion Group", "In November, the Cupertino Library Adult Book Discussion Group"],
      ["Nobel Prize winning author, Abdulrazak Gurnah.", "Nobel Prize-winning author Abdulrazak Gurnah."],
      ["the East African Island of Zanzibar.", "the East African island of Zanzibar."],
      ["However when she finds", "However, when she finds"],
      ["raise her son, instead.", "raise her son instead."],
      ["Years later when Karim is a University student", "Years later, when Karim is a university student"],
      ["There Badar is treated as a servant although", "There, Badar is treated as a servant, although"],
      ["Fauzia, Karim's beautiful studious girlfriend teaches", "Fauzia, Karim's beautiful, studious girlfriend, teaches"],
      ["on the third Thursday morning at 11 am, and on the third Thursday evening", "on the third Thursday morning at 11 am and on the third Thursday evening"],
      ["Walk-ins welcome as space allows.", "Walk-ins are welcome as space allows."],
      ["Basic English knowledge recommended.", "A basic knowledge of English is recommended."],
      ["Registration is not required but space is limited.", "Registration is not required, but space is limited."],
      ["children who have completed Kindergarten through", "children who have completed kindergarten through"],
      ["The adult Non-Fiction book group", "The Adult Nonfiction Book Group"],
      ["November 19th at 7:30 PM In Our Program Room Fiction ", "November 19th at 7:30 PM in our program room. Fiction: "],
      ["—New York Times Library copies", "—New York Times. Library copies"],
      ["available for check out here.", "available for checkout here."],
      ["Time Required The time needed", "Time Required: The time needed"],
      ["About Sourcewise Since 1973", "About Sourcewise: Since 1973"],
      ["Siblings are welcomed. September 15 October 20 November 17 December 8.", "Siblings are welcome. September 15; October 20; November 17; December 8."],
      [
        "Join us at Milpitas for our Little Learners STEAM series. " +
          "Each month we will nurture curiosity and discover new things through engaging and fun activities. " +
          "Registration is required. Parents must participate with their child aged 3-5. " +
          "Siblings are welcome. September 15; October 20; November 17; December 8.",
        "At Milpitas Library's monthly Little Learners series, children ages 3 to 5 explore STEAM through hands-on activities. " +
          "Registration is required. Parents must participate alongside their children, and siblings are welcome. " +
          "The series meets on September 15, October 20, November 17, and December 8.",
      ],
      ["A long running game of Dungeons", "A long-running game of Dungeons"],
      ["and sometimes shorter oneshots. Teen drop ins to watch the", "and sometimes shorter one-shots. Teen drop-ins to watch the"],
      [
        "A long-running game of Dungeons and Dragons, 5th edition and sometimes shorter one-shots. Teen drop-ins to watch the game are welcome.",
        "The club plays a long-running game of Dungeons and Dragons (5th edition), with occasional shorter one-shots. Teens are welcome to drop in and watch the game.",
      ],
      [
        "Teens are welcome to drop in and watch the game. The game is currently full,",
        "Teens are welcome to drop in and watch. The game is currently full,",
      ],
      // Retain the provider and class logistics from the listing.
      [
        /\bArts Foundation\. Relieve Stress and anxiety; Increase energy and vitality; Improve physical health\. Friday afternoons, 1-3 PM In the Auditorium(?:\.|(?= |$))/g,
        "Arts Foundation. Classes meet Friday afternoons from 1 to 3 PM in the auditorium.",
      ],
      ["the Flying Rooster arrives there is hope", "the Flying Rooster arrives, there is hope"],
      ["taught at a beginner to intermediate level. Regular attendance", "taught at a beginner-to-intermediate level. Regular attendance"],
      ["in the order of when the assessment is taken. Confirm assessment", "in the order in which the assessments are taken. Confirm assessment"],
      ["10:30-11:00 AM Storytime: 11:00-12:00 PM Stay & Play Thank you to", "10:30-11:00 AM: Storytime; 11:00-12:00 PM: Stay & Play. Thank you to"],
      ["on: October 3rd October 10th. For", "on: October 3rd and October 10th. For"],
      ["at Once and Navalny; a father-to-be tries", "at Once and Navalny, a father-to-be tries"],
      ["wrong. MPA Rating: PG-13 104 minutes. For", "wrong. MPA Rating: PG-13. 104 minutes. For"],
      ["Información y asistencia disponible en inglés, español", "Información y asistencia disponibles en inglés, español"],
      ["Korea by Barbara Demick. (2009) Based on Demick's interviews over a seven year period with six", "Korea by Barbara Demick (2009). The book is based on Demick's interviews over a seven-year period with six"],
      ["registration is required; walk-in while supplies last.", "registration is required; walk in while supplies last."],
      ["email us at ask@lib.sccgov.org Un taller gratuito", "email us at ask@lib.sccgov.org. Un taller gratuito"],
      ["Dance: Bachata & Merengue Class will be", "Dance: Bachata & Merengue. Class will be"],
      ["will guide you and your families through the vital decisions required to secure their future and avoid", "will guide you and your families through the vital decisions required to secure your future and avoid"],
      ["Drive. Schedule an Appointment using QR code below: For More Information email Aprille Walsh at: aprillew@stanford.edu. For accessibility", "Drive. Schedule an appointment using the QR code below. For more information, email Aprille Walsh at aprillew@stanford.edu. For accessibility"],
      ["finish your craft. Although if you like, you", "finish your craft. If you like, you"],
      ["cling with solid tempura paint sticks. All", "cling with solid tempera paint sticks. All"],
      ["for a more laid back viewing, or sit", "for a more laid-back viewing, or sit"],
      ["film is rated PG we recommend ages", "film is rated PG, we recommend ages"],
      ["In this class local maker Bea", "In this class, local maker Bea"],
      ["Each participant will leave with 3 individual soaps and the know-how to make your own at home!", "Each participant will leave with 3 individual soaps and the know-how to make their own at home!"],
      ["body rhymes, songs, very short and simple picture books.", "body rhymes, songs, and very short and simple picture books."],
      ["At our book club meeting we will discuss", "At our book club meeting, we will discuss"],
      ["at Woodland Library for check out.", "at Woodland Library to check out."],
      [
        SCCLD_BOOK_BUGS_DECEMBER_COPY,
        `${SCCLD_BOOK_BUGS_DECEMBER_INTRO.replace("Then The Book Bugs Club", "Then the Book Bugs Club")} ${SCCLD_BOOK_BUGS_DECEMBER_ATTENDANCE}`,
      ],
      // End-of-field anchors add sentence punctuation without altering an
      // address, extending a link, or cutting off later source instructions.
      [/email us at (ask@lib\.sccgov\.org|ask@sccl\.org)$/g, "email us at $1."],
      [/envíenos un correo electrónico ask@lib\.sccgov\.org$/g, "envíenos un correo electrónico a ask@lib.sccgov.org."],
      ["Eric's three week journey begins in Milan and then on to lakes", "Eric's three-week journey begins in Milan and continues to lakes"],
      ["Without easy access to healthcare, experiencing frequent food shortages, life", "Without easy access to healthcare and with frequent food shortages, life"],
      ["educate people of the songs, dances, art, food, and ways of life", "educate people about the songs, dances, art, food, and ways of life"],
      ["Join us at the Cupertino Library 3:30-4:30 PM!", "Join us at the Cupertino Library from 3:30 to 4:30 PM!"],
      ["Students in Kindergarten to 8th grade", "Students in kindergarten through 8th grade"],
      SCCLD_LEGO_CLUB_BUILD_EDIT,
      ["We will be painting mini canvases, enjoy some snacks and have Gilmore Girls on in the background.", "We will paint mini canvases, enjoy some snacks and have Gilmore Girls on in the background."],
      ["book club focusing on Manga!", "book club focusing on manga!"],
      [
        /The first (\d+) registrants will receive their very own copy of the first book of the series to keep \(you will be notified (\d+ weeks?) before we meet for book club\) and you can pick up your copy at the Adult Reference desk \(downstairs\)\./gi,
        "The first $1 people to register each get a copy of the first book to keep. The library will notify them $2 before the meeting. They can pick up their copies downstairs at the Adult Reference Desk.",
      ],
      [
        "This month we will be reading: Komi Can't Communicate. Available as a book and e-book (Libby).",
        "This month's book is Komi Can't Communicate, available in print and as an e-book through Libby.",
      ],
      ["(Available on Libby, and in library)", "(available on Libby and in the library)."],
      ["(408)866-1991", "(408) 866-1991"],
      ["For children 3rd grade to 8th grade.", "For children in 3rd through 8th grade."],
      ["This program is for children from grades K-8.", "This program is for children in grades K-8."],
      ["No registration required, just come and learn to fold origami!", "No registration required; just come and learn to fold origami!"],
      [
        /Please join us as we learn (\d+) origami projects! Each project will be demonstrated step-by-step\. Origami paper is provided\. No registration required; just come and learn to fold origami!/g,
        "Learn $1 origami projects with step-by-step demonstrations. Origami paper is provided. No registration is required.",
      ],
      ["children currently in grades Kindergarten through 8th grade.", "children currently in kindergarten through 8th grade."],
      ["Parents and caregivers are welcome to join and help your child (children).", "Parents and caregivers are welcome to join and help their children."],
      ["Space debris, artificial spacecraft and objects that have ceased functioning, are accumulating", "Space debris—artificial spacecraft and objects that have ceased functioning—is accumulating"],
      ["Carla Pantoja Carla, born", "Carla Pantoja: Carla, born"],
      ["Carla has directed SF Shakes Shakespeare on Tour production of Romeo and Juliet and Comedy of Errors and Assistant Directed", "Carla has directed SF Shakes' Shakespeare on Tour productions of Romeo and Juliet and Comedy of Errors and assistant-directed"],
      ["the SF Mime Troupe in the Bay Area to name a few.", "the SF Mime Troupe in the Bay Area, to name a few."],
      ["Vinay Pande Vinay Pande is", "Vinay Pande: Vinay Pande is"],
      ["He later worked as a researcher at the prestigious Bell Labs and holds 15 technology patents, and co-authored technical publications and books.", "He later worked as a researcher at the prestigious Bell Labs, holds 15 technology patents, and has co-authored technical publications and books."],
      ["Sowmya Renukuntla Sowmya is", "Sowmya Renukuntla: Sowmya is"],
      ["Levi Strauss & Co. On the Corporate Insights team", "Levi Strauss & Co. on the Corporate Insights team"],
      ["Join us for a Henna program", "Join us for a henna program"],
      ["Learn about this traditional body art, and how to apply henna to yourself.", "Learn about this traditional body art and how to apply henna to yourself."],
      ["Henna tattoos are temporary, but can last", "Henna tattoos are temporary but can last"],
      [/a Ph\.\s*D\.\s+from UC Santa Barbara investigating/gi, "a Ph.D. from UC Santa Barbara investigating"],
      [
        /^([A-Z][a-z]+day, [A-Z][a-z]+ \d{1,2}), (\d{1,2}(?::\d{2})? [AP]M) (Room \d+) Join us for more creative exploration/g,
        "$1 at $2 in $3. Join us for more creative exploration",
      ],
      [
        /Or work on the prompt for the night: Mix Media Jumbo Bookmark [–-] create a (\d+ x \d+) bookmark using acrylic paint, collage, pens, markers and more\./g,
        "Or try the evening's prompt and make a $1 mixed-media jumbo bookmark with acrylic paint, collage, pens, markers, and more.",
      ],
      [
        /Supplies will be provided but you can bring your own art journal or favorite supplies Sign-up online ([A-Z][a-z]+ \d{1,2}, \d{4}) at/g,
        "Supplies will be provided, but you can bring your own art journal or favorite supplies. Online registration opens $1, at",
      ],
      [
        /(\b(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day, (?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2})(?= at \d)/g,
        "$1,",
      ],
      ["You may sign up in groups of four, or as individuals.", "You may sign up in groups of four or individually."],
      [
        "Bring your unfinished artwork, sketchbook or journal and your curiosity.",
        "Bring your curiosity along with your unfinished artwork, sketchbook, or journal.",
      ],
      [
        "at Cupertino library with Alyanna Poniente, pediatric occupational therapist",
        "at Cupertino Library with Alyanna Poniente, a pediatric occupational therapist",
      ],
      SCCLD_SENSORY_PLAY_AUDIENCE_EDIT,
      [
        "Parents/caregivers must stay and participate with their children.",
        "Parents or caregivers must stay and participate with their children.",
      ],
      [
        "Join us for an hour of fun building with LEGOs. Children will use their creativity and engineering skills to free build anything they can imagine. " +
          "This is a drop-in program. No registration needed. Space is limited and children will be asked to wait outside if capacity is reached. Younger siblings and parents are asked to wait outside.",
        "Children can spend an hour using their creativity and engineering skills to build whatever they like with LEGO bricks. Drop in without registering. " +
          "Space is limited. Children will be asked to wait outside if the room is full. Parents and younger siblings are asked to wait outside.",
      ],
      [
        "Limited instruction is available but please note that this is not a class. No registration required. Materials not provided.",
        "The circle is an informal group with limited instruction. Bring your own materials. No registration is required.",
      ],
      [
        "Join us for Family Storytime for all ages in our program room! This storytime series is suitable for all ages and will " +
        "feature stories, songs, rhymes and dances, all to encourage the development of crucial early literacy skills.",
        "Family Storytime welcomes all ages to our program room for stories, songs, rhymes, and dances that build early literacy " +
        "skills.",
      ],
      [
        "Come warm yourself with a little fun and whole lot of wonder. All ages are welcome at this very seasonal magic show at " +
        "Saratoga Library.",
        "Come warm yourself with a little fun and a whole lot of wonder. Saratoga Library welcomes all ages to this winter magic " +
        "show.",
      ],
      [
        "Join the children's librarians for a fun, interactive 25-minute toddler storytime for early walkers and 1- and 2-year-olds in the Orchard Room on Wednesday and Thursday mornings. Storytimes will be filled with stories, music, and fun activities!",
        "Join the children's librarians for a 25-minute interactive storytime with stories, music, and activities for early walkers and 1- and 2-year-olds. Storytime takes place in the Orchard Room on Wednesday and Thursday mornings.",
      ],
      [
        "Come join the fun every Wednesday for Baby Storytime & Stay and Play at the Los Altos Library! Non-walking babies (ages 0-1) and their caregivers can join a 20-minute program with catchy songs, silly rhymes, gentle movement, baby sign language, and short books.",
        "Babies who aren't walking yet (ages 0-1) and their caregivers can join a 20-minute storytime with songs, rhymes, gentle movement, baby sign language, and short books.",
      ],
      [
        "Stick around afterward for our popular \"Stay & Play\" session, where babies can explore fun, age-appropriate toys, and you can chat with other local parents and caregivers! It's the perfect weekly activity to boost early literacy, build community, and make some wonderful memories. Please feel free to bring a small blanket for your baby's comfort!",
        "Afterward, babies can explore age-appropriate toys during Stay & Play while parents and caregivers chat. The program helps build early literacy. You can bring a small blanket for your baby.",
      ],
      [
        "Calling all the children in Grades 1 and 2! Join us for a special book club session with the book, Sarah " +
          "Ponakey, Storycatcher and Maskwa's Tipi Tales by Sita MacMillan.",
        "Children in grades 1 and 2 can join this special session to discuss \"Sarah Ponakey, Storycatcher and " +
          "Maskwa's Tipi Tales\" by Sita MacMillan.",
      ],
      // Apply the homework introduction after the source hours are normalized.
      [
        "Are you a student in grades K-6 who needs help with homework? Tutors offer homework help Monday through Thursday from 4 p.m. to 5:30 p.m.",
        "Tutors help students in grades K-6 with homework Monday through Thursday from 4 p.m. to 5:30 p.m.",
      ],
      [
        "Are you a student in grades K-6 who needs help with homework? Tutors are available to help with homework on Mondays and Wednesdays from 4 to 5:30 p.m.",
        "Tutors help students in grades K-6 with homework on Mondays and Wednesdays from 4 to 5:30 p.m.",
      ],
      [
        "Please note: As a parent or caregiver, you must stay in the Courtyard or Children's Room while your child participates in the program.",
        "Parents and caregivers must stay in the Courtyard or Children's Room while their children participate.",
      ],
      [
        "Please note: As a parent or caregiver, please stay in the Children's Room while your child participates in the program.",
        "Parents and caregivers, please stay in the Children's Room while your child participates in the program.",
      ],
      [
        "Limited copies of A Court of Splintered Harmony will be available at the adult reference desk, these are not holdable or renewable.",
        "Limited copies of A Court of Splintered Harmony will be available at the adult reference desk. These copies can't be placed on hold or renewed.",
      ],
      [
        "Bring your thoughts and theories to share for the next book. Let's dive into the magic together!",
        "Share your thoughts on the book and your theories about what happens next.",
      ],
      [
        "Limited copies of A Court of Splintered Harmony will be available at the adult reference desk. " +
          "These copies can't be placed on hold or renewed. Or you can place a copy on hold here.",
        "The adult reference desk will have a limited number of copies of A Court of Splintered Harmony. " +
          "You can't place those copies on hold or renew them. To place a hold on another copy, see the library's event page.",
      ],
      [
        "Try your luck at Winter Bingo! For children in grades TK and up. Generously sponsored by the Friends of Cupertino Library.",
        "Children in transitional kindergarten and up can play Winter Bingo. The game is sponsored by the Friends of Cupertino Library.",
      ],
      [
        /Let's make a winter craft together! For children ages (\d+)\+\. Generously sponsored by the Friends of Cupertino Library\./g,
        "Children ages $1 and up can make a winter craft together. The activity is sponsored by the Friends of Cupertino Library.",
      ],
      [
        "Join wildlife photographer, Joan Sparks on a journey",
        "Join wildlife photographer Joan Sparks on a journey",
      ],
      [
        "Join wildlife photographer Joan Sparks on a journey to see the warlords of the air – owls, hawks, falcons, vultures and eagles, also referred to as raptors. " +
          "These birds of prey are superbly equipped for their lives as predators and swiftly carry out the roles given to them by nature. " +
          "Come and see these amazing birds that might call your backyard home!",
        "Wildlife photographer Joan Sparks shares images of owls, hawks, falcons, vultures, and eagles. " +
          "Learn how these birds of prey, known as raptors, are adapted for life in the wild. Some may even live near you.",
      ],
      [
        "Join us for a fun, interactive, and informative event at Cupertino Library with Alyanna Poniente, a pediatric occupational " +
          "therapist from Development Is Child's Play, as she explores sensory regulation and resources for babies and toddlers!",
        "Alyanna Poniente, a pediatric occupational therapist from Development Is Child's Play, will lead an interactive session at " +
          "Cupertino Library on sensory regulation and resources for babies and toddlers.",
      ],
      [
        "NASA's SOFIA mission was remarkable for several achievements. It confirmed the presence of water molecules on the surface " +
          "of the Moon, studied Pluto's atmosphere by capturing high-precision observations of Pluto crossing in front of distant " +
          "stars, mapped galactic magnetic fields, and analyzed interstellar chemistry in the Milky Way and star-forming regions.",
        "NASA's SOFIA mission confirmed the presence of water molecules on the Moon's surface. To study Pluto's atmosphere, the team " +
          "made high-precision observations as Pluto passed in front of distant stars. The mission mapped galactic magnetic fields and " +
          "analyzed interstellar chemistry in the Milky Way and in star-forming regions.",
      ],
      [
        "In addition to its many scientific discoveries, it recruited and trained science teachers to participate in SOFIA flights.",
        "The SOFIA team also recruited and trained science teachers to join the flights.",
      ],
      [
        "The Santa Clara Valley Cnps Chapter has an annual tradition: a winter celebration of the beauty and diversity of native " +
          "plant habitats and their denizens, as captured in photographs by you.",
        "Each winter, the Santa Clara Valley chapter of the California Native Plant Society (CNPS) showcases your photographs of " +
          "native plant habitats and wildlife.",
      ],
      [
        "on Thursday, January 14 to view photos of notable plant and nature excursions during the previous year.",
        "on Thursday, January 14, to see photos from last year's nature outings.",
      ],
      [
        "Join us early for our social hour, 6:00-6:55 pm, to mingle with like-minded nature enthusiasts. The main program starts " +
          "at 6:55 pm.",
        "Meet other nature enthusiasts from 6:00 to 6:55 PM during the social hour. The main program starts at 6:55 PM.",
      ],
      // Run after the Orchard Room and book discussion edits above, which
      // can supply the opening and closing phrases on a fresh import.
      [
        /If you can attend(?: this meeting, please|,) register online and pick up your copy of the book at the Children's Reference Desk at either Los Altos or Woodland Library\. Please read the book before our meeting\./g,
        "If you plan to attend, register online. Pick up your copy from the Children's Reference Desk at Los Altos Library or Woodland Library. Please read the book before we meet.",
      ],
      // A second prose pass strips standalone "register online" sentences.
      [
        "If you plan to attend, register online. Pick up your copy from the Children's Reference Desk",
        "If you plan to attend, sign up online. Pick up your copy from the Children's Reference Desk",
      ],
      [
        "Please read the book before we meet. We'll discuss the book and do a related activity at the meeting.",
        "Please read the book before we meet. We'll discuss it and do a related activity.",
      ],
      [
        "Please read the book before we meet. At the meeting, we will discuss the book and do a fun activity.",
        "Please read the book before we meet. We'll discuss it and do an activity.",
      ],
      [
        /In this class, local maker and textile artist Bea Byrne will guide you through designing and mixing your own personalized (soaps|candles)\. Choose the colors and scents that best suit you personally, mixing and matching to create unique combinations\. Each student will leave class with (\d+) individual \1, as well as the know-how to make more at home!/g,
        "Local maker and textile artist Bea Byrne will show you how to make $1. Mix and match colors and scents. You'll take home $2 $1 and learn how to make more.",
      ],
      SCCLD_LIMITED_SPACE_EDIT,
      [
        "Join Los Altos Library for a New Year's celebration just for kids! Children and their families are invited to join Los Altos Library as we count down to the New Year at Noon!",
        "Los Altos Library invites kids and their families to count down to the new year at noon.",
      ],
      ["Join us for a hilarious show with lots of puppets, magic, and FUN for the whole family!", "The whole family can enjoy a comedy show with puppets and magic."],
      [
        /For accessibility accommodations \(e\.g\., ASL\), please fill out the online form at sccld\.org\/accessibility (?:(\d+)\+|at least (\d+)) days prior to the event\./g,
        (_match, plusDays, minimumDays) => `To request accommodations such as ASL interpretation, submit the form at sccld.org/accessibility at least ${plusDays ?? minimumDays} days before the event.`,
      ],
      [
        /Read it and meet us on ((?:Monday, )?[A-Z][a-z]+ \d{1,2})(?:st|nd|rd|th) at (\d{1,2}(?::\d{2})? [AP]M) in the Auditorium of Milpitas Library\./g,
        (_match, date, time) => `Read the book before we meet on ${date}${date.includes(",") ? "," : ""} at ${time} in the Milpitas Library auditorium.`,
      ],
      [
        "A magic show by magician Mike Della Penna, inspired by the most magical season of the year! Come warm yourself with a little " +
          "fun and a whole lot of wonder. Saratoga Library welcomes all ages to this winter magic show.",
        "Magician Mike Della Penna performs a winter show at Saratoga Library. All ages are welcome.",
      ],
      [
        /A free workshop presented by the Santa Clara County Office of Education and The Reading Program of the Santa Clara County Library District\. This workshop will provide practical and fun tips for parents and caregivers to support their child's early learning skills\. No registration needed\. For parents and caregivers with children (\d+) to (\d+) years old\./g,
        "Parents and caregivers of children ages $1 to $2 can learn practical ways to support early learning at home. The Santa Clara " +
          "County Office of Education and The Reading Program of the Santa Clara County Library District offer this free workshop. No " +
          "registration is required.",
      ],
      [
        "Get ready for a bubbly good time! Join us for a mesmerizing bubble show with Miss Molly Bubbles, where the ordinary becomes extraordinary. Witness incredible feats of bubble artistry, from giant bubbles to intricate formations. The show is for all ages.",
        "Miss Molly Bubbles creates giant bubbles and intricate bubble formations in this show for all ages.",
      ],
      [
        /Due to limited space, we will start handing out free tickets (\d+) minutes before this event\. Groups will be limited to one adult\./g,
        "Space is limited. The library starts handing out free tickets $1 minutes before the event. Each group may include only one adult.",
      ],
      [
        /Are you a student in grades (K|\d+)-(\d+) who needs help with homework\? Tutors are available to help with homework on Wednesday and Thursday from/g,
        "Tutors help students in grades $1–$2 with homework on Wednesday and Thursday from",
      ],
      [
        "Please note: As a parent or caregiver, you must stay in the Children's Room while your child participates in the program.",
        "Parents and caregivers must stay in the Children's Room while their children participate.",
      ],
      [
        "Join us for our monthly Teatime Book Chatter at Saratoga Library. We meet on the third Thursday of each month. This month, we will be discussing Theo of Golden by Allen Levi. Please visit the Adult Reference Desk at Saratoga Library to register and pick up a copy of the book.",
        "Teatime Book Chatter meets at Saratoga Library on the third Thursday of each month. The group will discuss \"Theo of Golden\" by Allen Levi. Register and pick up a copy at the library's Adult Reference Desk.",
      ],
      [
        /All adult knitters and crocheters are welcome\. No registration is required\. We're always happy to meet someone new, so please feel free to join us\. Meet new friends, start a new project, or finish an old one\. Please note: This is mostly a social group for knitters and crocheters aged (\d+) and older\. It is not intended to be a class for regular knitting and crochet instruction\./g,
        "Knitters and crocheters ages $1 and older can meet other crafters, start a project, or finish one. The group focuses on socializing. It isn't set up for regular lessons. No registration is required.",
      ],
      [
        /Children are invited to a special yoga experience at Milpitas Library inspired by the Railway Rollick Play Space! Through mindful movement, stretching, and breathing, children will be able to explore the joy of wellness\. For children ages (\d+)-(\d+)\./g,
        "Children ages $1–$2 can practice mindful movement, stretching, and breathing at Milpitas Library. The Railway Rollick Play Space inspired this yoga session.",
      ],
      [
        "Join us for our monthly Mystery Book Club at Saratoga Library. We meet on the first Monday of each month. This month, we will be discussing Hot Wings and Homicide by Carmela Dutra. The author will be visiting our book club to discuss the Food Truck Mysteries series, the writing process, and all the fun that goes into creating a cozy mystery. Drop by the Adult Reference Desk at Saratoga Library to sign up for the meeting and pick up a copy of the book.",
        "Saratoga Library's Mystery Book Club meets on the first Monday of each month. The club will discuss \"Hot Wings and Homicide\" by Carmela Dutra. Dutra will join the group to talk about her Food Truck Mysteries series and how she writes cozy mysteries. Sign up and pick up a copy at the library's Adult Reference Desk.",
      ],
      [
        /Join us for our monthly Campbell Book Club at Campbell Library\. We meet on the first Monday of each month at (\d+(?::\d+)? [AP]M)\. For the month of January, we will be discussing A Far-Flung Life by M\.L\. Stedman\. Be ready for a fun and lively discussion! Place a copy of A Far-Flung Life by M\.L\. Stedman on hold or stop by the Campbell Library adult reference desk to pick up a copy of the book\./g,
        "Campbell Book Club meets at Campbell Library on the first Monday of each month at $1. In January, the group will discuss \"A Far-Flung Life\" by M.L. Stedman. Place the book on hold or pick up a copy at the library's adult reference desk.",
      ],
      [
        "Readers will be able to track their reading through a log and have fun along the way!",
        "Children can keep a reading log to track their progress.",
      ],
      [
        /A study space for ages (\d+)-(\d+) to get ready for finals\. Come ready to study, then take a breather with short DIY crafts, coloring pages, snacks, and more to help you destress and recharge!/g,
        "Teens ages $1–$2 can study for finals and take breaks with quick crafts, coloring pages, and snacks.",
      ],
      [
        /Bay Area Games Day is a full day of convention-style open gaming that has been happening at the library since (\d{4})\./g,
        "Bay Area Games Day has taken place at the library since $1. The event features a full day of convention-style open gaming.",
      ],
      [
        "New to the children's area at Milpitas Library? Have questions about how to find the right books for your child? Learn the " +
          "differences between the children's collections and how to use the catalog and readers' advisory tools to identify and locate " +
          "books for your children. This program is for parents and caregivers of children from birth through eighth grade. By the end of " +
          "the program, attendees will be able to tell the collections apart and choose the best ones for their children, use print and " +
          "digital readers' advisory tools to find materials, and narrow catalog searches with filters.",
        "Learn to find books for your child at Milpitas Library. This program is for parents and caregivers of children from birth " +
          "through eighth grade. Compare the children's collections to see which ones suit your child. Find book recommendations with print " +
          "and digital readers' advisory tools. Learn how to narrow your catalog searches with filters.",
      ],
      [
        "If you have specific questions you'd like answered during the program, please email Luke at ",
        "If you have a question for the session, email Luke at ",
      ],
      [
        "After storytime, caregivers are welcome to stay and play. There will be toys for babies to explore. Please feel free to bring a " +
          "blanket to sit on.",
        "Babies and caregivers can stay to play with toys after storytime. You can bring a blanket to sit on.",
      ],
      [
        "Gather your friends and family to team up and test your random trivia knowledge. There will be prizes!",
        "Compete for trivia prizes with friends and family.",
      ],
      [
        /Teams can have (\d+)[-–](\d+) people\. Please note the total number of participants on your team when you register\./g,
        "Teams can have $1–$2 people. When you register, give the total number of people on your team.",
      ],
      [
        /Calling all children ages (\d+)[-–](\d+)! Children can practice and learn about fine motor skills at three stations\. Limited to (\d+) children\. No registration required\. Please arrive on time\. For children ages \1[-–]\2 and their parents and caregivers\./g,
        "Children ages $1–$2 can practice fine motor skills at three stations. Space is limited to $3 children. No registration is " +
          "required. Please arrive on time. Parents and caregivers of children ages $1–$2 are welcome.",
      ],
      [
        "Changemaker readers will be able to discuss the book and make a cultural craft that represents the main character or theme of " +
          "the book.",
        "Readers can discuss the book and make a cultural craft inspired by its main character or theme.",
      ],
      [
        "Space is limited. Vehicle parking may be limited. A small number of strollers may be parked outside the Children's Room; no " +
          "strollers in the Community Room, please.",
        "Space is limited. Parking may also be limited. There is room for a few strollers outside the Children's Room. Please keep " +
          "strollers out of the Community Room.",
      ],
      [
        "We will be playing family-friendly dance music throughout this program. Additionally, balloons may pop at our balloon drop. Let " +
          "the librarian know if you would like to borrow a pair of ear defenders for your child.",
        "Family-friendly dance music plays throughout the event. Balloons may pop during the drop. Ask the librarian if you'd like to " +
          "borrow ear defenders for your child.",
      ],
      [
        "This event may be visually busy, with kids at different activity stations, using bright colors and craft supplies. Crafts at " +
          "this event may include the use of glue, tape, paint, and other supplies that may be wet or sticky. Children are always free to " +
          "skip these activities if they prefer.",
        "Bright colors and activity at several craft stations may make the room look busy. Glue, tape, paint, and other craft supplies " +
          "may feel wet or sticky. Children can skip any of these activities.",
      ],
      [
        "Children of all ages and their families: join us as we count down to the new year with a fun dance party! Thank you to the " +
          "Friends of the Cupertino Library for sponsoring this and other great programs at the Cupertino Library.",
        "Children of all ages and their families can dance and count down to the new year together. Thanks to the Friends of the " +
          "Cupertino Library for sponsoring this and other library programs.",
      ],
      [
        "Children in grades 1 and 2 can join this special session to discuss \"Sarah Ponakey, Storycatcher and Maskwa's Tipi Tales\" " +
          "by Sita MacMillan. Changemakers Book Club celebrates early chapter books with culturally diverse voices and stories! " +
          "Readers can discuss the book and make a cultural craft inspired by its main character or theme. This book club is for " +
          "children currently in first or second grade.",
        "Children currently in grades 1 and 2 can join Changemakers Book Club for a special discussion of \"Sarah Ponakey, " +
          "Storycatcher and Maskwa's Tipi Tales\" by Sita MacMillan. They can also make a cultural craft inspired by the book's main " +
          "character or theme. The club features early chapter books with culturally diverse voices and stories.",
      ],
      [
        /Generously sponsored by the Friends of Cupertino Library[.!]/g,
        "The Friends of Cupertino Library sponsor this program.",
      ],
      ["Pay cash, check, Zelle, card, or Venmo.", "You can pay with cash, a check, a card, Zelle, or Venmo."],
      [
        "No registration is required; walk in while supplies last. The program space is for adults and teens (ages 13+) only. " +
          "Please browse children's events if you are interested in events for younger ages.",
        "No registration is required. Drop in while supplies last. The program space is reserved for adults and teens ages 13 and " +
          "up. See the library's event listings for activities for younger children.",
      ],
      [
        "Are you interested in volunteering for Homework Help? Please visit our volunteer page to find out how to be a Homework " +
          "Help volunteer.",
        "Visit the library's volunteer page to learn how to get involved with Homework Help.",
      ],
      [
        "Registration opens the 3rd Monday of the month. Children must register for this program in person at the Children's " +
          "Reference Desk and may register for one reading session each month.",
        "Registration opens on the 3rd Monday of the month. Children must sign up in person at the Children's Reference Desk. " +
          "Each child may register for one reading session per month.",
      ],
      [
        "Thank you to Furry Friends P.A.T.S. (Pet Assisted Therapy Services) - www.furryfriends.org - for co-sponsoring this " +
          "program.",
        "Furry Friends P.A.T.S. (Pet Assisted Therapy Services) co-sponsors this program. Learn more at www.furryfriends.org.",
      ],
      [
        "This storytime will be noisy with singing, instruments, and pre-recorded music. Let the librarian know before storytime " +
          "begins if you would like to borrow a pair of ear defenders for your child.",
        "Singing, instruments, and recorded music will make the room noisy. To borrow ear defenders for your child, ask the " +
          "librarian before storytime begins.",
      ],
      [
        "This storytime is usually very busy with lots of families moving around. This storytime sometimes includes the use of " +
          "soft scarves, weighted beanbags, and other textured items. Children are always free to skip these activities if they " +
          "prefer.",
        "The room is usually busy, with many families moving around. Some sessions include activities with soft scarves, weighted " +
          "beanbags, and other textured items. Children can skip any of these activities.",
      ],
      [
        "Join us for stories, songs, a flannel board story, fingerplay, and a craft project with a children's librarian in " +
          "Mandarin and English. For children and their caretakers.",
        "A children's librarian leads storytime in Mandarin and English for children and their caregivers. Hear stories, " +
          "including one told on a flannel board. Sing songs, try fingerplay, and make a craft.",
      ],
      [
        /The room closes at (\d{1,2}:\d{2} [AP]M), so please give yourself enough time to finish your craft\. \(And of course you're welcome to complete it at home\.\)/g,
        "The room closes at $1. If you need more time, you can finish your craft at home.",
      ],
      [
        "Please park strollers in the rear of the room, furthest from the entrance doors.",
        "Please park strollers at the back of the room, farthest from the entrance doors.",
      ],
      ["Please park strollers in the Children's room.", "Please park strollers in the Children's Room."],
      [
        "Join us for fun stories, fingerplays, action rhymes and songs!",
        "Join us for stories, fingerplays, action rhymes, and songs!",
      ],
      [
        "Come to the Los Altos Library to work on your current family history research project in the company of other " +
          "genealogy hobbyists.",
        "Research your family history alongside other genealogy enthusiasts at Los Altos Library.",
      ],
      [
        "While this is not an instructional session, you can get peer support for questions as well as access to the library's " +
          "genealogy collection, including Ancestry and other databases.",
        "The session has no formal instruction. You can ask other researchers questions and use the library's genealogy " +
          "collection, including Ancestry and other databases.",
      ],
      [
        "Hosted by volunteers from the Los Altos Chapter, Daughters of the American Revolution.",
        "Volunteers from the Los Altos Chapter of the Daughters of the American Revolution host the sessions.",
      ],
      [
        /Offered by Bob Min, Cpfa, Cepa Certified Plan Fiduciary Advisor Certified Exit Planning Advisor Lpl Registered Representative Ca Insurance License (\d+)\./gi,
        "The instructor is Bob Min, a Certified Plan Fiduciary Advisor (CPFA), Certified Exit Planning Advisor (CEPA), " +
          "and LPL registered representative (CA insurance license $1).",
      ],
      [
        "Volunteers will not only help repair your broken items, but will also teach you how to fix things yourself.",
        "Volunteers will help repair your broken items and show you how to fix them yourself.",
      ],
      [
        "For this session, the following repairs will be offered: Small electrical appliances such as coffeemakers, lamps, etc. " +
          "Small non-electrical items: mechanical tools, jewelry clasps, etc. Clothes mending: loose buttons, ripped seams, and patching holes.",
        "They can help with small electrical appliances such as coffeemakers and lamps, as well as small non-electrical items such as " +
          "mechanical tools and jewelry clasps. They can also sew on loose buttons, mend ripped seams, and patch holes in clothing.",
      ],
      [/This program is made possible by the Friends of the Milpitas Library$/g, "$&."],
      [
        /Children are invited to a special yoga experience at Campbell Library inspired (?:by )?the Dreamy Downtown Play Space! Through mindful movement, stretching, and breathing, children will be able to explore the joy of wellness\. For children ages (\d+)[-–](\d+)\./g,
        "Children ages $1–$2 can practice mindful movement, stretching, and breathing at Campbell Library. " +
          "The Dreamy Downtown Play Space inspired this yoga session.",
      ],
      [
        "and have fun making art together! Program is designed for adults and teens. All materials will be provided.",
        "and have fun making art together! This workshop is for adults and teens. All materials will be provided.",
      ],
      LIBRARY_CAPACITY_EDIT,
      SCCLD_REPAIR_ORDER_EDIT,
      [
        "ESL Conversation Club continues at Cupertino Library this year. Please join us for this fun sharing experience. " +
          "Improve your English listening and speaking skills and learn about other cultures in a supportive environment.",
        "At Cupertino Library's ESL Conversation Club, you can practice speaking and listening in English and learn about other cultures.",
      ],
      [/Babies who aren't walking yet \(ages (\d+)-(\d+)\)/g, "Babies who aren't walking yet (ages $1–$2)"],
      [
        "Come practice your reading skills and read aloud to a friendly dog or cat — your very own furry audience!",
        "Practice reading aloud to a friendly dog or cat.",
      ],
      [
        /Join our quest for valor! Kids ages (\d+)[-–](\d+) are invited to register for our (\d{4}) (Intermediate|Introduction to) Dungeons and Dragons for Tweens\./g,
        "Kids ages $1–$2 can register for the $3 $4 Dungeons and Dragons for Tweens series.",
      ],
      [
        // Only combine dates in pairs when each pair names the same month.
        /The group meets every other week from (\d{1,2}:\d{2}) to (\d{1,2}:\d{2}) for six meetings\. We meet on the following dates: ([A-Z][a-z]+) (\d{1,2}); \3 (\d{1,2}); ([A-Z][a-z]+) (\d{1,2}); \6 (\d{1,2}); ([A-Z][a-z]+) (\d{1,2}); \9 (\d{1,2})\./g,
        "The group meets every other week from $1 to $2. The six meeting dates are $3 $4 and $5, $6 $7 and $8, and $9 $10 and $11.",
      ],
      [
        "The intermediate session meets every other week for 12 weeks and is for players who already have experience with D&D. " +
          "We will be playing an ongoing campaign with level 3 characters. " + SCCLD_TWEEN_SCHEDULE,
        "This 12-week program is for kids who have played D&D before. They use level 3 characters in an ongoing campaign. " +
          SCCLD_TWEEN_SCHEDULE_COPY,
      ],
      [
        "The introductory session meets every other week for 12 weeks and is perfect for players who don't yet know how to play. " +
          "We will build characters together and learn the rules as we go! " + SCCLD_TWEEN_SCHEDULE,
        "In this 12-week program, beginners create characters together and learn the rules as they play. " + SCCLD_TWEEN_SCHEDULE_COPY,
      ],
      [
        "Players are encouraged to register only if they are able to attend all meetings (with exceptions for illnesses and other unexpected events).",
        "The library asks players to register only if they expect to attend every meeting. It makes exceptions for illness and other unexpected events.",
      ],
      [
        /Boost your child's academic confidence! Students in grades K[-–](\d+) can receive free homework assistance at Saratoga Library\. Sessions are led by enthusiastic college volunteer tutors who can help clarify concepts and reinforce learning\./g,
        "Students in grades K–$1 can get free homework help at Saratoga Library. College volunteers explain concepts and help students practice what they've learned.",
      ],
      LIBRARY_GRADE_RANGE_EDIT,
      [
        /Join us for a fun game night at the Saratoga Library! We will have a variety of board games to choose from\. Drop in anytime from (\d+(?::\d+)?) to (\d+(?::\d+)?) p\.m\. to play\./g,
        "Drop in at Saratoga Library anytime from $1 to $2 p.m. and choose from a variety of board games.",
      ],
      [
        /Everyone is invited to play board games! Join us on the second Sunday of the month from (\d+:\d+ [AP]M) to (\d+:\d+ [AP]M)\. We have board games for all ages: adults, teens, and children\. Come with friends & family! \(The room closes at (\d+:\d+ [AP]M), so come early enough to have time to finish your game\.\)/g,
        "Bring friends and family to play board games on the second Sunday of the month from $1 to $2. There are games for adults, teens, " +
          "and children. The room closes at $3, so allow enough time to finish your game.",
      ],
      [
        "Calling all 3rd and 4th graders! Please join us for Voyagers Book Club.",
        "Voyagers Book Club is for 3rd and 4th graders.",
      ],
      [
        "Kids are invited to join our Holiday Craft Series! Each session features a different hands-on project to celebrate the magic of " +
          "the holiday season. Come make memories (and decorations!) with us.",
        "Kids try a different hands-on project at each session of the Holiday Craft Series. Projects include holiday decorations.",
      ],
      [
        "Let's discuss the adventures and themes throughout the book and make a craft.",
        "Talk about the adventures in the book, explore its themes, and make a craft.",
      ],
      [
        "A craft and snacks will be provided. In-person signup opens",
        "The meeting includes a craft and snacks. In-person signup opens",
      ],
      [
        /Join the Freedom Readers Book Club if you're in grades (\d+) to (\d+)! This month's book is/g,
        "This month's Freedom Readers Book Club pick for grades $1–$2 is",
      ],
      [
        /Children are invited to a special yoga experience at Saratoga Library inspired the Redwood Romp Play Space! Through mindful movement, stretching, and breathing, children will be able to explore the joy of wellness\. For children ages (\d+)[-–](\d+)\./g,
        "Saratoga Library's yoga class is inspired by the Redwood Romp Play Space. Children ages $1–$2 can practice mindful " +
          "movement, stretching, and breathing.",
      ],
      [
        /^([A-Z][a-z]+day, [A-Z][a-z]+ \d{1,2}, \d{4}), (Room [\dA-Z-]+) Follow the story of Odysseus/g,
        "The workshop takes place on $1, in $2. Follow the story of Odysseus",
      ],
      [
        "Feel the anger and compassion of the Greek Gods and narrowly escape danger waiting in the depths of the sea and in " +
          "the paradise of unexplored islands.",
        "Along the way, he faces both the anger and the compassion of the Greek gods. He narrowly escapes danger in the " +
          "depths of the sea and on unexplored islands.",
      ],
      [
        /Hi friends! Join us for our fun Merry Pixie Pages, a special storytime filled with stories, songs, and fingerplays that spark giggles, wiggles, and wonder! This storytime is for children ages (\d+) to (\d+) and their families\./g,
        "Children ages $1 to $2 and their families can enjoy stories, songs, and fingerplays at Merry Pixie Pages.",
      ],
      [
        "This fun and engaging storytime supports early literacy through music, movement, and interactive play. Every rhyme, song, and " +
          "story helps build the skills kids need to become confident readers. Come to Merry Pixie Pages, where the love of reading " +
          "begins! No sign-up, just show up!",
        "Rhymes, music, movement, and play help children build early reading skills. No registration is required.",
      ],
      [
        "All materials will be provided while supplies last. If the program is at full capacity, participants will be added to a " +
          "waitlist until a spot opens up.",
        "The library provides all materials while supplies last. If the program fills up, staff will add you to a waitlist until a " +
          "spot opens.",
      ],
      [
        /Join us on Tuesday mornings for Baby Bouncers Lapsit \(for non-walking babies up to (\d+) months old\)\./g,
        "Babies up to $1 months old who aren't walking yet can join their caregivers at Baby Bouncers Lapsit on Tuesday mornings.",
      ],
      [
        "This is a program for babies and caregivers with an early literacy focus on traditional nursery rhymes, lap bounces, body " +
          "rhymes, songs, and very short and simple picture books.",
        "Traditional nursery rhymes, lap bounces, body rhymes, songs, and short picture books help babies build early literacy skills.",
      ],
      [
        "Caregivers are welcome to attend our Stay and Play session after the program.",
        "Caregivers can join Stay and Play afterward.",
      ],
      [
        "This thirty-minute story time features lots of movement, singing, and action.",
        "Families sing and move together during this half-hour storytime.",
      ],
      [
        "Stressed about finals? Come study at the library! The library will offer drinks and snacks during the last days of finals, " +
          "while supplies last. The study space is for high schoolers only.",
        "This study space is for high school students only. During the final days of exams, the library offers drinks and snacks while " +
          "supplies last.",
      ],
      [
        "Practice speaking English in an informal and supportive group; make new friends too! No registration is required, and you do " +
          "not need to attend every week.",
        "Practice speaking English and make new friends in a relaxed, supportive group. No registration is required. You don't have to " +
          "attend every week.",
      ],
      [
        "Are you a teen studying for finals? We have the Community Room reserved for you and your friends to study in a friendly " +
          "atmosphere. The room is open during regular library hours.",
        "The library has reserved the Community Room for teens studying for finals. Teens can study there with friends during " +
          "regular library hours.",
      ],
      [
        "This month, the club will discuss 'What Can We Know: A Novel' by Ian McEwan.",
        "This month, the club will discuss \"What Can We Know: A Novel\" by Ian McEwan.",
      ],
      [
        "The Los Altos Library Now Read This book club meets on the last Monday of the month to discuss both fiction and " +
          "non-fiction books that will help us make sense of today's world.",
        "Los Altos Library's Now Read This book club meets on the last Monday of each month to discuss fiction and nonfiction that " +
          "help readers make sense of today's world.",
      ],
      [
        "If you are caring for an aging parent, spouse, relative, friend, or loved one, this presentation is for you! Sourcewise will be visiting Milpitas Library to give a presentation on how to support adult caregivers.",
        "Do you care for an aging parent, spouse, relative, friend, or other loved one? At Milpitas Library, Sourcewise will explain how to support adult caregivers.",
      ],
      [
        "Vehicle parking may be limited. Space to park strollers outside the Children's Room is limited. Please leave strollers outside during storytime.",
        "Parking may be hard to find. During storytime, please leave strollers outside the Children's Room, where there's space for only a few.",
      ],
      [
        "Please join us for our evening storytime! There will be songs, silliness, and (of course) stories. Pajamas are welcome.",
        "Enjoy an evening of songs, stories, and silliness. Pajamas are welcome.",
      ],
      [
        "Join us for music, stories, and joyful play at this storytime perfect for families with young children. Music and movement " +
          "help our littlest learners develop their communication skills, their imagination, and their connection with the loving grown-ups in their lives. Let's sing!",
        "Families with young children can sing, play, and listen to stories together. Music and movement help children communicate, " +
          "use their imaginations, and bond with their caregivers.",
      ],
      [
        /Need a social story\? Email ([\w.+-]+@[\w.-]+\.\w+) to request a digital social story to help your child feel prepared for storytime\./g,
        "Email $1 for a digital social story to help your child know what to expect at storytime.",
      ],
      [
        "Join us for stories, songs, and more at this storytime designed especially for toddlers!",
        "Toddlers can listen to stories and sing along.",
      ],
      [
        "Join us for evening Family Storytime in our program room! This storytime series is suitable for all ages and will feature stories, songs, rhymes and dances, all to encourage the development of crucial early literacy skills. Parents and children will listen together, learn together, and sing together.",
        "At evening Family Storytime in the program room, parents and children of all ages sing, dance, and share stories and rhymes. These activities help children build early literacy skills.",
      ],
      [
        /Join the children's librarians for a (\d+)-minute interactive storytime with stories, music, and activities for early walkers and (\d+)- and (\d+)-year-olds\./g,
        "The children's librarians lead $1 minutes of stories, music, and activities for early walkers and children ages $2 and $3.",
      ],
      [
        /Join us for stories, music, movement and more at our preschool storytime in the Orchard Room on Thursday afternoons at (\d{1,2}:\d{2} p\.m\.) Preschool storytime is suitable for children ages (\d+)[–-](\d+) and their caregivers\./g,
        "Join us in the Orchard Room on Thursdays at $1 for stories, music, and movement. Preschool storytime is designed for children ages $2–$3 and their caregivers.",
      ],
      [
        /Join us for a fun-filled storytime featuring movement, singing, and action! These (\d+)-minute sessions focus on early literacy by sharing stories and songs in both English and Mandarin Chinese\./g,
        "Families sing, move, and share stories in English and Mandarin Chinese during these $1-minute sessions. The activities help children build early literacy skills.",
      ],
      [
        /(^|[.!?] )Sponsored by the Friends of Saratoga Libraries\./g,
        "$1The Friends of Saratoga Libraries sponsor the event.",
      ],
      [
        /Stories and songs for ages (\d+) to (\d+)\. This storytime features singing and movement for very young toddlers who are ready to get up and move\./g,
        "Toddlers ages $1 to $2 who are ready to get up and move can enjoy stories and songs at this active storytime.",
      ],
      [
        /This (\d+)-minute storytime features movement, singing, and action! The early literacy focus is on sharing stories and songs in English and Mandarin Chinese\./g,
        "During this $1-minute storytime, families sing, move, and share stories in English and Mandarin Chinese to build early literacy skills.",
      ],
    ],
    blurb: [
      [", with no registration or sign-up required.", ". No registration is required."],
      [
        "Color with the whole family at a drop-in session offering coloring pages in a range of themes, designs and difficulty levels.",
        "Families can drop in and choose coloring pages with different themes and designs, from simple to intricate.",
      ],
      [
        "Play board games with friends and family at a Sunday afternoon session with games for adults, teens, and children.",
        "Bring friends and family on Sunday afternoon to play board games for children, teens, and adults.",
      ],
      [
        /Make felted snowmen at a monthly craft session for ages (\d+) and up, held on a second Saturday this season\./g,
        "Make felted snowmen at the monthly craft session for ages $1 and up. This session falls on the second Saturday of the month.",
      ],
      [
        /Make your own soaps with local maker and textile artist Bea Byrne, choosing (?:colors and scents and mixing your own combinations|the colors and scents you want to combine)\./g,
        "Mix colors and scents to make your own soaps with local maker and textile artist Bea Byrne.",
      ],
      [
        "Make your own candles with local maker Bea Byrne, choosing colors and scents to mix into a personalized " +
          "combination.",
        "Mix colors and scents to make your own candles with local maker Bea Byrne.",
      ],
      [
        "Sit for a holiday caricature portrait drawn by caricaturist David Mejia at Campbell Library.",
        "Pose for a holiday caricature by David Mejia at Campbell Library.",
      ],
      [
        "Watch Marc Griffiths' award-winning ventriloquism show, with puppets and magic, at the Milpitas Library with the whole family.",
        "Bring the family to Milpitas Library for Marc Griffiths' award-winning ventriloquism show featuring puppets and magic.",
      ],
      [
        "Follow along with Falun Dafa exercise and meditation in the auditorium on Friday afternoons, offered by the Classical Arts Foundation.",
        "The Classical Arts Foundation offers Falun Dafa exercises and meditation in the auditorium on Friday afternoons.",
      ],
      [
        "Build with LEGOs and talk books with fellow fourth- to sixth-graders at a club reading Spy Ring by Sarah Beth Durst.",
        "Students in fourth through sixth grade can discuss Spy Ring by Sarah Beth Durst and build with LEGO bricks.",
      ],
      ...SCCLD_BOOK_CREDIT_EDITS,
      [
        "Meet other fourth and fifth graders in the Orchard Room to talk about Happy Town by Greg van Eekhout at this book club.",
        "Fourth and fifth graders can discuss Happy Town by Greg van Eekhout in the Orchard Room.",
      ],
      [
        /Meet other students in grades (\d+)-(\d+) at the Los Altos Library's To Be Read Book Club to talk about books\./g,
        "Los Altos Library's To Be Read Book Club welcomes students in grades $1–$2.",
      ],
      ["with fellow 5th to 8th graders, then make a craft at the book club.", "with other students in grades 5–8, then make a craft."],
      [
        /Sing, move, and hear short picture books with your (\d+)-(\d+)-month-old at this Thursday morning storytime\./g,
        "Sing, move, and share short picture books with your toddler at Thursday morning storytime for ages $1–$2 months.",
      ],
      [
        "Hear picture books, flannel board stories, and fingerplays with your preschooler at this early literacy storytime.",
        "Enjoy picture books and flannel board stories with your preschooler and join in the fingerplays.",
      ],
      [
        "Count down to the new year at noon with your kids, a midday celebration that ends well before bedtime.",
        "Count down to the new year with your kids at noon, well before bedtime.",
      ],
      [
        "Join a monthly discussion of mystery fiction, with A Beautiful Blue Death by Charles Finch as this month's book.",
        "Discuss Charles Finch's A Beautiful Blue Death at this month's mystery book club meeting.",
      ],
      [
        "Bring your baby to hear stories, songs, and fingerplays, then stay for playtime after.",
        "Bring your baby for stories, songs, and fingerplays, then stay for playtime.",
      ],
      [
        /^Play a campaign alongside other kids ages (\d+[-–]\d+) who already know D&D, in a session that meets every other week for (\d+) weeks\.$/g,
        "Kids ages $1 who already know D&D can play in a campaign. The group meets every other week for $2 weeks.",
      ],
      [
        "Learn to play Dungeons and Dragons from scratch in a biweekly 12-week series for kids ages 8-12, with registration.",
        "Learn to play Dungeons and Dragons from scratch in a 12-week series for kids ages 8-12. The group meets every other week. Registration is required.",
      ],
      [
        "Build whatever you imagine with LEGOs in a free-build session for kids in grades K-8, with drop-in, no-registration attendance and limited space.",
        "Kids in grades K-8 can build whatever they imagine with LEGO bricks. Drop in without registering. Space is limited.",
      ],
      [
        "Bring K-6 homework to the library's Monday tutors, who help students work through assignments during the 4:00 PM session; walk-ins are welcome as space allows.",
        "Tutors help students in grades K-6 with homework at Monday's 4:00 PM session. Walk-ins are welcome as space allows.",
      ],
      SCCLD_WHY_WE_SLEEP_TITLE_EDIT,
      [
        "Work on your own family history research alongside other genealogy hobbyists, using whatever computer, reference materials, or notebook you bring.",
        "Work on your family history research alongside other genealogy hobbyists. Bring what you need, such as a computer, reference materials, or a notebook.",
      ],
      [
        /^Learn ten things to review in your finances at the start of the year, and set new goals in (Room \d+)\.$/g,
        "Review ten areas of your finances and set goals for the new year. The class meets in $1.",
      ],
      [
        "Hear seasonal books and a few songs from Santa's Helpers at an evening storytime suited to all ages.",
        "Santa's Helpers will read seasonal books and may sing a couple of songs at this evening storytime for all ages.",
      ],
      [
        "Play board games and card games with the family, with choices suited to ages 6 through adult.",
        "Bring the family to play board games and card games for ages 6 and up.",
      ],
      [
        "Team up with family and friends to answer trivia questions for prizes, with teams of 2 to 6 for kids in grades 2 and up with a caretaker.",
        "Team up with family and friends to answer trivia questions for prizes. Teams of 2 to 6 must include at least one caretaker. Kids in grades 2 and up can play.",
      ],
      [
        "Practice speaking English in a supportive group conversation and meet new people, with no registration and basic English recommended.",
        "Practice speaking English and meet new people in a supportive group. No registration is required. Basic English is recommended.",
      ],
      [
        "Paint with watercolors at an adult workshop with supplies provided, no registration needed, and seating first-come, first-served.",
        "Paint with watercolors at a workshop for adults. Supplies are provided. No registration is needed, and seating is first come, first served.",
      ],
      [
        "Hear poems read aloud or share your own at an open mic presented by Poetry Los Altos, no poet required.",
        "Hear poems read aloud or share your own at an open mic presented by Poetry Los Altos. You don't have to be a poet to attend.",
      ],
      [
        "Join fellow 3rd and 4th graders to talk about Blue Star's Vice Principal Problem at this Monday afternoon book club.",
        "Discuss 'Blue Stars: Mission One: The Vice Principal Problem' with other 3rd and 4th graders at this Monday afternoon book club.",
      ],
      [
        "Make snowy-themed crafts and play winter-style games with your toddler or preschooler",
        "Make snow-themed crafts and play winter games with your toddler or preschooler",
      ],
      [
        "Join your 3-5 year old in hands-on STEAM activities designed to spark curiosity at Milpitas Library.",
        "Parents join their children ages 3 to 5 for hands-on STEAM activities at Milpitas Library.",
      ],
      [
        "Join a Falun Dafa qi gong class at Milpitas Library to relieve stress and build energy.",
        "Practice Falun Dafa meditation and exercises in the Milpitas Library auditorium.",
      ],
      [
        "Learn to fold three origami projects, each demonstrated step by step, with paper provided for kids in kindergarten through 8th grade.",
        "Kids in kindergarten through 8th grade can learn to fold three origami projects step by step. Paper is provided.",
      ],
      [
        "Bring your knitting or crochet project, swap ideas, and get help when you're stuck among fellow yarn lovers.",
        "Bring your knitting or crochet project to swap ideas and get help from fellow knitters and crocheters.",
      ],
      [
        /Stretch, breathe, and move in a kids' yoga session inspired by the Railway Rollick Play Space, for ages (\d+)[-–](\d+) with online registration\./g,
        SCCLD_RAILWAY_YOGA_BLURB,
      ],
      [
        /Kids ages (\d+)[-–](\d+) can stretch, breathe, and move in a yoga session inspired by the Railway Rollick Play Space\. Register online\./g,
        SCCLD_RAILWAY_YOGA_BLURB,
      ],
      [
        "Meet fellow cubers, pick up new solving techniques, and hang out with the Milpitas High School Rubik's Cube Club, for ages 12 and up.",
        "Cubers ages 12 and up can meet other players and learn new solving techniques with the Milpitas High School Rubik's Cube Club.",
      ],
      [
        "Watch the teen Dungeons and Dragons game at Los Altos Library; player seats are currently full.",
        "Teens can drop in to watch the Dungeons and Dragons game at Los Altos Library. All player spots are currently filled.",
      ],
      [
        "Make eco friendly wrapping paper with paper, paint, and pens at Crafter Dark, and come ready to get a little messy.",
        "Use paper, paint, and pens to make eco-friendly wrapping paper at Crafter Dark. Come ready to get a little messy.",
      ],
      [
        "Bring your non-walking baby to sing, move, and play with caregivers at Los Altos Library.",
        "Babies who aren't walking yet and their caregivers can enjoy songs, movement, and playtime at Los Altos Library.",
      ],
      [
        "Bring your knitting or crochet project to the Cupertino Library and work alongside other adult makers on Friday afternoons, with no sign-up needed.",
        "Bring your knitting or crochet project to Cupertino Library on Friday afternoons and work on it with other adults. No sign-up is needed.",
      ],
      [
        "Join a Dungeons & Dragons campaign, grabbing a premade character sheet or bringing your own, with snacks provided for ages 13 and up.",
        "Players ages 13 and up can join the Dungeons & Dragons campaign. Pick up a premade character sheet or bring your own. Snacks are provided.",
      ],
      [
        "Try a new art technique and make a piece to take home at this art therapy session for kids 10 and up with their caregivers.",
        "At this art therapy session, try a new technique and make a piece to take home. Kids ages 10 and up and their adult caregivers are welcome.",
      ],
      SCCLD_READERS_ADVISORY_EDIT,
      [
        "Bring K-5 homework and work with volunteer tutors who provide basic school supplies as space allows.",
        "Bring K–5 homework for help from volunteer tutors. Walk-ins are welcome as space allows, and basic school supplies are provided.",
      ],
      [
        "Talk story, artwork, characters, and themes with fellow teens at this manga book club, after reading the series' first book beforehand.",
        "Read the first book in the series before the meeting, then discuss its story, artwork, characters, and themes with other teens.",
      ],
      [
        /^Play Winter Reading Bingo at (.+? Library), a free program for readers of all ages that earns a prize\.$/g,
        "Readers of all ages can play Winter Reading Bingo for free at $1 and earn a prize.",
      ],
      [
        "Read aloud to a friendly dog or cat at the library, bringing a book from home or borrowing one from the Children's Room.",
        "Read aloud to a friendly dog or cat at the library. Bring a book from home or borrow one from the Children's Room.",
      ],
      [
        /Bring your (\d+-to-\d+-year-old) to rotate through three stations that practice fine motor skills, with no registration required\./g,
        "Bring your $1 to practice fine motor skills at three activity stations. No registration required.",
      ],
      ["Grab your guitar, ukulele, or voice and perform for a welcoming crowd of fellow musicians.", "Sing or play an instrument for a welcoming crowd of fellow musicians."],
      ["Sing songs, play fingerplays, and share rhymes", "Sing songs, do fingerplays, and share rhymes"],
      [/Build with (?:Legos|LEGOs) or Duplos\b/g, "Build with LEGO or DUPLO bricks"],
      [
        "Sing, move, and hear stories with your 1-to-2-year-old at Cupertino Library, in a storytime built for toddlers too active for laps.",
        "Toddlers ages 1 to 2 can sing, move, and listen to stories at Cupertino Library.",
      ],
      ["Bring a torn stuffed animal, missing button, or worn patch and mend it together with fellow sewers.", "Bring a damaged stuffed animal or clothing that needs a button or patch, and mend it with others."],
      [
        "Bring a damaged stuffed animal or clothing that needs a button or patch, and mend it with others.",
        "Bring a damaged stuffed animal or an item of clothing to mend together. You can replace buttons or patch holes.",
      ],
      [
        /^Watch the PG-rated holiday comedy Home Alone, a (\d+)-minute screening in room (\d+) made for families\.$/g,
        'Bring the family to a $1-minute screening of the PG-rated holiday comedy "Home Alone" in Room $2.',
      ],
      [
        "Watch Home Alone, the holiday comedy about eight-year-old Kevin McCallister left behind when his family flies to Paris.",
        "Watch Home Alone, the holiday comedy about eight-year-old Kevin McCallister, who gets left behind when his family flies to Paris.",
      ],
      [
        "See wildlife photographer Joan Sparks present her images of owls, hawks, falcons, vultures, and eagles in a talk on raptors.",
        "In her talk on raptors, wildlife photographer Joan Sparks shares photos of owls, hawks, falcons, vultures, and eagles.",
      ],
      [
        "Read aloud to a patient, furry listener and build reading confidence, in a program for kids who have finished grades K-5.",
        "Kids who have finished grades K-5 can build reading confidence by reading aloud to a patient, furry listener.",
      ],
      ["Watch Paddington 2 on the library screen at a Sunday matinee, a family comedy that many families treat as holiday viewing.", "Watch Paddington 2, a family comedy that has become a holiday favorite, at the library's Sunday matinee."],
      [
        "Listen as a Santa Clara County Sheriff's Deputy reads books and shares safety tips with children ages 0-5, with limited seating.",
        "A Santa Clara County sheriff's deputy reads books and shares safety tips with children ages 0-5. Seating is limited.",
      ],
      // Saratoga's dated listings confirm one-on-one help and walk-in order,
      // without identifying the instructors as library staff.
      [/^Get one-on-one help with your laptop, tablet, or phone from library tech staff on a first-come(?:, first-served)? basis\.$/g,
        "Get one-on-one help with your laptop, tablet, or phone on a first-come, first-served basis."],
      ["with a friend or new ones.", "with a friend or make new ones."],
      ["in the Children's Room, with a friend or make new ones.", "in the Children's Room with a friend, or make new friends."],
      [/Get homework help from tutors in grades ((?:K|\d+)-\d+), with/g, "Students in grades $1 can get homework help from tutors, with"],
      [/\bLegos\b/g, "LEGOs"],
      ["get help from tutors, basic school supplies provided as space", "get help from tutors; basic school supplies are provided as space"],
      ["Walk in with your K-6 homework and get help from tutors; basic school supplies are provided as space allows.", "Students in grades K-6 can drop in for help from tutors as space allows. Basic school supplies are provided."],
      ["Make fake snow using simple science with Lynbrook High Wi STEM at Saratoga Library, with all ages welcome.", "Use simple science to make fake snow with Lynbrook High WiSTEM at Saratoga Library. All ages are welcome."],
      ["Race your team to assemble a puzzle fastest,", "Race with your team to assemble a puzzle the fastest,"],
      [
        "Team up with three friends to race through the same 500-piece jigsaw puzzle against other teams, then check out the puzzle swap.",
        "Teams of four race to finish the same 500-piece puzzle. Bring a complete puzzle for the swap.",
      ],
      [
        "Race to finish a 500-piece jigsaw puzzle, then browse the puzzle swap. Sign up on your own or with a group of four.",
        "Teams of four race to finish the same 500-piece puzzle. Bring a complete puzzle for the swap.",
      ],
      ["to hear stories, music, and activities in the Orchard Room.", "to hear stories and music and take part in activities in the Orchard Room."],
      ["made for children 0-5 and their families.", "for children ages 0 to 5 and their families."],
      [
        "Talk through Craig Childs' book about archaeological plunder and obsession with fellow readers at the Cupertino Library non-fiction discussion.",
        "Discuss Craig Childs' book about archaeological plunder and obsession with the nonfiction book group at Cupertino Library.",
      ],
      ["supermassive blackholes grow", "supermassive black holes grow"],
      [/\bLego\b/g, "LEGO"],
      [/\bfourth to sixth graders\b/g, "fourth- to sixth-graders"],
      [
        "Join a first and second grade book club discussing Sarah Ponakey, Storycatcher and Maskwa's Tipi Tales by " +
          "Sita MacMillan.",
        "Kids in first and second grade can discuss \"Sarah Ponakey, Storycatcher and Maskwa's Tipi Tales\" by Sita " +
          "MacMillan.",
      ],
      [
        "See a slideshow of native plant habitats and wildlife, captured in photographs by local chapter members, at the Santa " +
          "Clara Valley chapter's annual winter celebration.",
        "At the Santa Clara Valley chapter's annual winter celebration, see a slideshow of members' photos of native plant " +
          "habitats and wildlife.",
      ],
      [
        "Make your own pair of mixed media earrings with local sustainable artist Gigi Farmer, with all materials provided for " +
          "adults and teens.",
        "Adults and teens can make mixed-media earrings with local artist Gigi Farmer, who works sustainably. All materials are " +
          "provided.",
      ],
      [
        /Make your own festive book or gift bag with markers, stencils, and other designs, in a session for teens ages (\d+)-(\d+)\./g,
        "Teens ages $1–$2 can use markers and stencils to decorate a book bag or gift bag with festive designs.",
      ],
      [
        "Watch magician Mike Della Penna perform a winter-themed magic show at Saratoga Library, with a program open to all ages.",
        "Saratoga Library welcomes all ages to Mike Della Penna's winter magic show.",
      ],
      [
        "Make a surprise art project alongside kids, teens, and adults at this all-ages crafting afternoon, with supplies provided.",
        "All ages can try a surprise art project at this afternoon craft session. Supplies are provided.",
      ],
      [
        "Pick up practical tips for supporting your child's early learning skills at a free workshop for parents and caregivers, with no registration needed.",
        "Parents and caregivers can pick up tips for helping children learn at home. The workshop is free, and no registration is required.",
      ],
      [
        /Students in grades (K|\d+)-(\d+) can get homework help from tutors, with walk-ins welcome as space allows and no registration required\./g,
        "Students in grades $1–$2 can get homework help from tutors without registering. Walk-ins are welcome as space allows.",
      ],
      [
        /Bring your (\d+)-to-(\d+)-year-old to practice fine motor skills at three activity stations\. No registration required\./g,
        "Children ages $1–$2 can practice fine motor skills at three activity stations. No registration is required.",
      ],
      [
        "Join the monthly mystery book club to talk through Hot Wings and Homicide by Carmela Dutra with fellow readers.",
        "Discuss Carmela Dutra's \"Hot Wings and Homicide\" at the monthly mystery book club.",
      ],
      [
        "Talk through A Far-Flung Life by M.L. Stedman with fellow readers at the monthly Campbell Book Club meeting.",
        "Discuss \"A Far-Flung Life\" by M.L. Stedman at the monthly Campbell Book Club meeting.",
      ],
      [
        /Bounce along with nursery rhymes, body rhymes, songs, and short picture books in a Tuesday session for non-walking babies up to (\d+) months and their caregivers\./g,
        "Babies up to $1 months old who aren't walking yet can join their caregivers on Tuesday for bounces, nursery rhymes, body rhymes, songs, and short picture books.",
      ],
      [
        "Study for finals in a dedicated space for high schoolers, with drinks and snacks available while supplies last.",
        "High school students can study for finals in a space reserved for them. Drinks and snacks are available while supplies last.",
      ],
      [
        "Play board games all day at a convention-style open gaming event, whether you learn a new game or bring a favorite.",
        "Learn a new board game or bring a favorite for a full day of convention-style open play.",
      ],
      [
        "Join the Milpitas Library book club to talk through Octavia Butler's Parable of the Talents with fellow science fiction and fantasy readers.",
        "Discuss Octavia Butler's \"Parable of the Talents\" with the Science Fiction and Fantasy Book Club at Milpitas Library.",
      ],
      [
        "Join fellow readers at Cupertino Library to talk through Charles Portis's novel True Grit, which follows Mattie Ross as she hunts " +
          "her father's murderer.",
        "Discuss Charles Portis's \"True Grit\" at Cupertino Library. The novel follows Mattie Ross as she hunts for her father's murderer.",
      ],
      [
        "Join fellow adult readers to talk through Matthew Walker's Why We Sleep: Unlocking the Power of Sleep and Dreams in a nonfiction " +
          "book discussion.",
        "Join other adults for a nonfiction discussion of Matthew Walker's \"Why We Sleep: Unlocking the Power of Sleep and Dreams.\"",
      ],
      [
        "Talk through Sarah J. Maas's A Court of Splintered Harmony with fellow readers and share your theories for the next book.",
        "Discuss Sarah J. Maas's \"A Court of Splintered Harmony\" and share your theories about the next book.",
      ],
      [
        /Play chess and meet other kids in grades K-(\d+); registration isn't required, though space is limited, and it's not a class\./g,
        "Kids in grades K–$1 meet to play chess without formal lessons. Space is limited, but registration isn't required.",
      ],
      [
        "Get homework help from tutors on Mondays and Wednesdays; walk-ins are welcome as space allows and basic school supplies are provided.",
        "Tutors offer homework help on Mondays and Wednesdays. Walk-ins are welcome as space allows. Basic school supplies are provided.",
      ],
      [
        "Play winter-themed bingo at the Cupertino Library with other kids in grades TK and up.",
        "Kids in transitional kindergarten and up can play winter-themed bingo at Cupertino Library.",
      ],
      [
        /Make a winter craft with other kids ages (\d+) and up, sponsored by the Friends of Cupertino Library\./g,
        "Kids ages $1 and up can make a winter craft at this event sponsored by the Friends of Cupertino Library.",
      ],
      [
        "Sing songs, do fingerplays, and share rhymes with your baby at this caregiver storytime.",
        "Share songs, fingerplays, and rhymes with your baby at storytime.",
      ],
      [
        "Team up with two to six family members or friends to answer random trivia questions and compete for prizes.",
        "Teams of two to six friends or family members answer trivia questions and compete for prizes.",
      ],
      [
        "Dance your way to a noon countdown with the kids at a family dance party open to children of all ages.",
        "Bring children of all ages to the family dance party and count down to noon together.",
      ],
      [
        "Sing songs, hear stories, follow a flannel board tale, and make a craft with a children's librarian in Mandarin and " +
          "English.",
        "Join a children's librarian for storytime in Mandarin and English. Sing songs, follow a flannel board story, and make a " +
          "craft.",
      ],
      [
        "Join a group discussion of Samantha Harvey's Orbital, with copies available by signing up at the adult reference desk.",
        "Discuss Samantha Harvey's \"Orbital\" with the group. Sign up at the adult reference desk to get a copy.",
      ],
      [
        "Join a book club discussion of A Psalm for the Wild-Built by Becky Chambers, with sign-up and copies available through " +
          "the library.",
        "Discuss Becky Chambers's \"A Psalm for the Wild-Built\" with the book club. Sign up and get a copy through the library.",
      ],
      [
        "Sing along to stories, fingerplays, and rhymes with your little ones at Saratoga Library's storytime.",
        "Share stories, fingerplays, and rhymes with your little ones at Saratoga Library's storytime.",
      ],
      [
        /Learn ten things to review in your finances as the new year begins, in a talk held in Room (\d+)\./g,
        "Review ten areas of your finances for the new year. The class meets in Room $1.",
      ],
      [
        "Bring a broken item and work with volunteers who repair small electrical appliances like coffeemakers and lamps while showing you how to fix things yourself.",
        "Bring a broken item to the Repair Cafe. Volunteers can show you how to fix small appliances such as coffeemakers and lamps.",
      ],
      [
        /Stretch, breathe, and move through a kids' yoga session inspired by the Dreamy Downtown Play Space, designed for ages (\d+) to (\d+)\./g,
        "Kids ages $1 to $2 can stretch, breathe, and move in a yoga session inspired by the Dreamy Downtown Play Space.",
      ],
      [
        /Learn a new board game or bring a favorite to a full day of convention-style open gaming running since (\d{4})\./g,
        "Learn a new board game or bring a favorite for a full day of open gaming. Bay Area Games Day dates back to $1.",
      ],
      [/Kids ages (\d+)-(\d+) who already know D&D/g, "Kids ages $1–$2 who already know D&D"],
      [/series for kids ages (\d+)-(\d+)\./g, "series for kids ages $1–$2."],
      [/other teens ages (\d+)-(\d+), then take breaks/g, "other teens ages $1–$2, then take breaks"],
      [
        /Bring K[-–](\d+) kids by Saratoga Library at (\d{1,2}(?::\d{2})? [AP]M) for free homework help from college volunteer tutors\./g,
        "Students in grades K–$1 can visit Saratoga Library at $2 for free homework help from college volunteers.",
      ],
      [/\bgrades K-(\d{1,2})(?= can (?:build|drop in)\b| at Milpitas Library\b)/g, "grades K–$1"],
      [
        /Bring your (\d+)-to-(\d+)-year-old for kids' yoga with stretching, breathing, and mindful movement inspired by the Redwood Romp Play Space\./g,
        "Kids ages $1–$2 can try yoga stretches, breathing exercises, and mindful movement inspired by the Redwood Romp Play " +
          "Space.",
      ],
      [
        "Hear Joss Lee trace Odysseus's ten-year voyage home from the Trojan War and connect it to the hero's journey, in a " +
          "teen workshop.",
        "In this teen workshop, Joss Lee connects Odysseus's ten-year voyage home from the Trojan War to the hero's journey.",
      ],
      [
        /Sing along, wiggle, and listen to stories and fingerplays at a storytime for children ages (\d+) to (\d+) and their families\./g,
        "Children ages $1 to $2 and their families can sing, wiggle, listen to stories, and join in fingerplays.",
      ],
      [
        /Make a picture out of stickers at this drop-in session for kids ages (\d+) to (\d+), between (\d+) and (\d+) PM\./g,
        "Kids ages $1 to $2 can drop in between $3 and $4 PM to make a picture with stickers.",
      ],
      [
        "Sing, move, and listen to picture books, flannel board stories, and fingerplays in a thirty-minute Saturday storytime built " +
          "for families.",
        "Families can sing, move, and try fingerplays at a half-hour Saturday storytime featuring picture books and flannel board " +
          "stories.",
      ],
      [
        "Bring your toddler to Campbell Library for Wednesday morning stories and songs in a storytime made for little ones.",
        "Bring your toddler to Campbell Library on Wednesday mornings for stories and songs.",
      ],
      [
        "Learn basic American Sign Language signs to use with your baby",
        "Learn basic signs in American Sign Language to use with your baby",
      ],
      [
        "Take your early walker or toddler to hear stories and music and take part in activities in the Orchard Room.",
        "Bring your early walker or toddler to the Orchard Room for stories, music, and activities.",
      ],
    ],
  },
  "Children's Discovery Museum": {
    description: [
      [
        /^Storytime in the Wonder Cabinet Forest for children ages (\d+) and under\.$/g,
        "Children ages $1 and under can enjoy storytime in the Wonder Cabinet Forest.",
      ],
      [
        /^Welcome spring, new beginnings, and the renewal of nature with this ancient holiday observed by more than (\d+(?:\.\d+)?) million people worldwide\./g,
        "Nowruz is an ancient holiday that marks the arrival of spring, new beginnings, and the renewal of nature. More than $1 million people worldwide observe it.",
      ],
    ],
    blurb: [
      [
        /^Celebrate the Persian new year with a family-friendly program marking spring's arrival, a holiday observed by more than (\d+(?:\.\d+)?) million people worldwide\.$/g,
        "Celebrate the Persian New Year and the arrival of spring in a family-friendly program. More than $1 million people worldwide observe the holiday.",
      ],
    ],
  },
  "Palo Alto City Library": {
    title: [
      [/^Button Making Pop-up for Teens!$/g, "Button-Making Pop-Up for Teens!"],
      [/^TLAB presents: (STEM Sense Workshop \[Ages \d+[-–]\d+\]|The Brave Fuzzy Author Talk)$/g, "TLAB Presents: $1"],
      [/^(TLAB Presents: STEM Sense Workshop) \[Ages (\d+)-(\d+)\]$/g, "$1 [Ages $2–$3]"],
      [/^Performance: Nathan's Fearless Five returns!$/g, "Performance: Nathan's Fearless Five Returns!"],
      [/^Family Craft: Pom Pom Photo Frames$/g, "Family Craft: Pom-Pom Photo Frames"],
      PALO_ALTO_FREDERICK_FIFE_AUTHOR_EDIT,
      PALO_ALTO_DRIVE_YOUR_PLOW_EDIT,
      [/^Documentary: UNAFF presents the Panama Deception$/gi, "Documentary: UNAFF presents The Panama Deception"],
      [/^Documentary Screening-Zora Neale Hurston: Claiming Space$/g, "Documentary Screening – Zora Neale Hurston: Claiming a Space"],
      [/^Rinconada Library's Holiday Movie Night: Polar Express$/g, "Rinconada Library's Holiday Movie Night: The Polar Express"],
      [
        /^Family concert: Dave Rocha Jazz Trio 'Adventures in Jazz' for children$/g,
        "Family Concert: The Dave Rocha Jazz Trio Performs 'Adventures in Jazz' for Children",
      ],
    ],
    attendanceNote: [
      ...PALO_ALTO_DROP_IN_TECH_PREP_EDITS,
      [
        PALO_ALTO_MACHINE_AVAILABILITY,
        "A limited number of machines are available on a first-come, first-served basis.",
      ],
      [
        "Space is limited! Check the Vintage Media Lab page to see if appointments are still available for the month.",
        "Appointments are limited. Check the Vintage Media Lab page for availability in the month you want to visit.",
      ],
      [
        "description says signup is optional and sends an email reminder",
        "description says signup is optional and that registrants receive an email reminder",
      ],
    ],
    description: [
      [/\b(December \d{1,2}: \d{1,2}:\d{2})-\s+(\d{1,2}:\d{2}) pm\./gi, "$1–$2 PM."],
      ["Participants will have tablespace to", "Participants will have table space to"],
      [
        /^Sculpt your dough into your very own snow person, then dress them up with a variety of accessories! Children ages (\d+[-–]\d+) are invited to make a unique snow person using dough, felt, pipe cleaners, ribbons, and more\./g,
        "Children ages $1 can sculpt a snow person from dough and dress it up with felt, pipe cleaners, ribbons, and more.",
      ],
      [
        /^Create and decorate a pom-pom photo frame! Children ages (\d+[-–]\d+) are invited to make a unique design using popsicle sticks, glue, sequins, buttons, and pom-poms\./g,
        "Children ages $1 can make and decorate a photo frame with popsicle sticks, glue, sequins, buttons, and pom-poms.",
      ],
      [
        "All materials will be provided. Family Craft events are designed for children and their adult companions to enjoy " +
          "together. Crafts will be available while supplies last, so please arrive on time.",
        "Adults and children can make the craft together. All materials are provided while supplies last, so please arrive on time.",
      ],
      [
        " * Registration is not required, but recommended if you'd like to get an email reminder. " +
          "Room capacity is limited so please arrive on time.",
        " Registration is optional. Sign up if you'd like an email reminder. Space is limited, so please arrive on time.",
      ],
      // The verified signup warning can move to the attendance note before this pass.
      ["Room capacity is limited so please arrive on time.", "Space is limited, so please arrive on time."],
      ["We'll ring in the new year with crafts, dancing and music,", "We'll ring in the new year with crafts, dancing, and music,"],
      ["From New York, Oberlin, Stanford and points in between,", "From New York, Oberlin, Stanford, and points in between,"],
      [
        "Here are the dates for 2027: January 2; March 6; May 1; July 3; September 4; November 6.",
        "The 2027 sessions are on January 2, March 6, May 1, July 3, September 4, and November 6.",
      ],
      [
        "Here's our reading list since January 2023. Here's our reading list, so far, for 2027",
        "The group's reading list goes back to January 2023. Here's the 2027 list so far",
      ],
      [
        "Noon: Publishers' presentations 1 p.m. Panel discussion with five authors 1:35 p.m. Presentations " +
          "2-3 p.m. Break 3 p.m. Panel discussion with five authors 3:30 p.m. Presentations",
        "Publishers' presentations start at noon. A panel discussion with five authors starts at 1 p.m. " +
          "Presentations begin at 1:35 p.m. The break runs from 2 to 3 p.m. " +
          "A panel discussion with five authors starts at 3 p.m., followed by presentations at 3:30 p.m.",
      ],
      PALO_ALTO_FREDERICK_FIFE_AUTHOR_EDIT,
      PALO_ALTO_DRIVE_YOUR_PLOW_EDIT,
      [
        "Local authors like Mike Trigg, Susie Hara and Olga Zilberbourg and visiting Andrey Kurkov (Diary of an Invasion) have attended our discussions",
        "Local authors such as Mike Trigg, Susie Hara, and Olga Zilberbourg, along with visiting author Andrey Kurkov (Diary of an Invasion), have attended our discussions",
      ],
      [
        /^\* The (March \d{1,2}) Mindfulness Meditation [Pp]rogram will be in the Ventura Technology Room \(Reboot Room\) on the 2nd Floor of the Mitchell Park Library\. \* /g,
        "The $1 session meets in the Ventura Technology Room (Reboot Room) on the 2nd floor of Mitchell Park Library. ",
      ],
      ...PALO_ALTO_DROP_IN_TECH_PREP_EDITS,
      [
        "On Being and Becoming: an Existentialist Approach to Life",
        "On Being and Becoming: An Existentialist Approach to Life",
      ],
      [
        "In order to ensure an engaging discussion in which all can participate, attendance is limited to registrants. " +
          "If the maximum capacity has been reached, please join the waitlist and you will be notified if you have been added to the group.",
        "Attendance is limited to registrants so everyone can take part in the discussion. " +
          "If the group is full, join the waitlist. You'll be notified if you're added to the group.",
      ],
      [
        "For December 6th: Topic: Epicurus's Challenge to Our Society: Raising a Tranquil Child ",
        "The December 6 discussion is titled \"Epicurus's Challenge to Our Society: Raising a Tranquil Child.\" ",
      ],
      [
        "For December 20th: Topic: Becoming an Epicurean? ",
        "The December 20 discussion is titled \"Becoming an Epicurean?\" ",
      ],
      [
        "Coloring pages will be available for the attendees. Registration required. Note: Registrations will be released for standby attendees at the start of the program.",
        "Coloring pages will be available for attendees. Registration is required. The library will release unclaimed spots to standby attendees when the program starts.",
      ],
      [
        "Learn more about them at www.clorofil.org.",
        "Learn more about Clorofil at www.clorofil.org.",
      ],
      [
        "Each session is 30 minutes of sitting meditation and 15 minutes of releasing meditation followed by 15 minutes of group sharing and Q&A.",
        "Each session includes 30 minutes of sitting meditation and 15 minutes of releasing meditation, followed by 15 minutes of group sharing and Q&A.",
      ],
      ["It is open to all levels of experience and no registration is required.", "It is open to all levels of experience, and no registration is required."],
      [
        /(\bfollowed by \d+ minutes of group sharing and Q&A\.) It is open to all levels of experience, and no registration is required\./g,
        "$1 People of all experience levels can attend without registering.",
      ],
      [
        "Registration required for children only. Adults do not need to register.",
        "Only children need to register.",
      ],
      // Normalize the source sentence before matching the whole Music & Movement description.
      ["This program is meant for families with children and no previous experience is needed!", "This program is meant for families with children, and no previous experience is needed!"],
      [
        "Bring your dancing feet to the Mitchell Park Library on Wednesday evenings for Music & Movement with Librarian Celina. Build early literacy skills through movement, songs, and dance. Instruments, songs, and dance moves will all be introduced so that everyone will be able to enjoy moving along to the music. This program is meant for families with children, and no previous experience is needed!",
        "Join Librarian Celina at Mitchell Park Library on Wednesday evenings for Music & Movement. Families with children learn songs and dance moves, try instruments, and build early literacy skills. No previous experience is needed.",
      ],
      PALO_ALTO_PHOTOGRAPHY_NAME_EDIT,
      [": NOT Available", ": unavailable"],
      [
        "Registration opens two weeks before the event date and is preferred for each individual session to adequately accommodate seating.",
        "Registration opens two weeks before the event. The library encourages you to register for each session so it can plan seating.",
      ],
      [
        "Are you getting ready to apply for Medicare and are confused by the different plans to choose from?",
        "Getting ready to apply for Medicare and unsure which plan to choose?",
      ],
      [
        "for a monthly workshop and learn more about the different plans that will work best for you and your family.",
        "for a monthly workshop on plan options for you and your family.",
      ],
      [
        "Are you interested in learning about the basics of a sewing machine? Open Sewing Studio is a space for both beginners looking to learn as well as experienced sewists looking for the time and space to work on their project.",
        "Want to learn how to use a sewing machine? Open Sewing Studio welcomes beginners and gives experienced sewists time and space to work on their projects.",
      ],
      [
        "Join us for a monthly meetup designed for intermediate and advanced photographers hosted by Matthew TW Huang. Whether you're into portrait, landscape, or any other type of photography, all are welcome!",
        "Matthew TW Huang hosts this monthly meetup for intermediate and advanced photographers. Whether you shoot portraits, landscapes, or something else, you're welcome.",
      ],
      [
        "Ideas for 5-10 min topics, photo stories, or presentations can be emailed to matthewtwhuang@gmail.com. There will be time for a couple of ideas to be presented at each meeting.",
        "Email ideas for 5- to 10-minute topics, photo stories, or presentations to matthewtwhuang@gmail.com. There's time to present a couple of ideas at each meeting.",
      ],
      [
        /Join Librarian Juliana on Saturdays from (\d{1,2}:\d{2})-(\d{1,2}(?::\d{2})? AM) at Mitchell Park Library/g,
        "Join Librarian Juliana on Saturdays from $1 to $2 at Mitchell Park Library",
      ],
      [
        "Here's a chance to talk to a writer about his writing process and to hear how he came to write this novel.",
        "Ask Oza about his writing process and how the novel came about.",
      ],
      [
        "What will we read next? It's anyone's guess. Members suggest books, and then vote on them.",
        "Members suggest books and vote on what to read next.",
      ],
      [
        "Celebrate the arrival of spring and new beginnings this Nowruz! Join Palo Alto City Library for a fun-filled Nowruz celebration at the Mitchell Park Community Center. More information to come!",
        "Welcome spring and new beginnings with Palo Alto City Library's Nowruz celebration at Mitchell Park Community Center. More details to come.",
      ],
      [
        /All materials are provided, and participants receive their very own kit to take home and continue exploring\. This program is for Kids Ages (\d+-\d+) only\. Materials provided!/gi,
        "All materials are provided, and participants get a kit to take home and continue exploring. This program is open only to children ages $1.",
      ],
      ["Ages 8–11 recommended Materials provided!", "Recommended for ages 8–11."],
      [
        "The mission is top secret, but we'll tell you this: it's all about balloon cars! Participants will build and experiment with balloon-powered cars, investigate the physics behind how they work, and apply that knowledge to improve their designs!",
        "Build and test balloon-powered cars, then use what you learn about physics to improve your design.",
      ],
      [/(This program is open only to children ages \d+)-(\d+)\./g, "$1–$2."],
      [
        "Join us in celebrating one of the most important American, female and Black authors in history with a screening of the PBS documentary Zora Neale Hurston: Claiming Space. While best know for her classic novel Their Eyes Were Watching God, this documentary delves deep into Hurston's work as an anthropologist and it's influence on her writing.",
        "Join us for a screening of the PBS documentary Zora Neale Hurston: Claiming a Space, about a major Black American writer. Hurston is best known for her novel Their Eyes Were Watching God. The film explores her work as an anthropologist and how it influenced her writing.",
      ],
      ["From the producer: \" Raised", "From the producer: \"Raised"],
      [
        "produced by Randall Mac Lowry and executive produced by Cameo George",
        "produced by Randall MacLowry and executive produced by Cameo George",
      ],
      [" https://www.pbs.org/wgbh/ameri... Interested in delving deeper", " Interested in delving deeper"],
      [
        /There will be three rooms with (over [\d,]+ )?books, CDs, DVDs, puzzles, etc\., new & gently used, all sorted, very reasonably priced!/g,
        "Browse $1new and gently used items across three rooms, including books, CDs, DVDs, and puzzles. Everything is sorted and reasonably priced.",
      ],
      [
        /^Don't miss this month's (Friends of the Palo Alto Library) Book Sale! Browse ((?:over [\d,]+ )?new and gently used items) across three rooms, including books, CDs, DVDs, and puzzles\./g,
        "At the $1 book sale, browse three rooms of $2, including books, CDs, DVDs, and puzzles.",
      ],
      [
        "For the safety and comfort of all participants, masks are suggested and room occupancy will be lower than usual.",
        "Organizers recommend masks for everyone's safety and comfort. Each room will have fewer people than usual.",
      ],
      [
        /Saturday Hours: Bargain Room: ([\d:]+ [AP]M) [–-] ([\d:]+ [AP]M); Children's Room: ([\d:]+ [AP]M) [–-] ([\d:]+ [AP]M); Main Room: ([\d:]+ [AP]M) [–-] ([\d:]+ [AP]M)\./g,
        "On Saturday, the Bargain Room is open from $1 to $2, the Children's Room from $3 to $4, and the Main Room from $5 to $6.",
      ],
      [
        /Sunday Hours: All Rooms: ([\d:]+ [AP]M) [–-] ([\d:]+ [AP]M)\./g,
        "On Sunday, all rooms are open from $1 to $2.",
      ],
      [
        /^Monthly book discussion on a graphic novel selected by the group! This program is for readers age (\d+) and up\./g,
        "The group picks a graphic novel to discuss each month. The club is open to readers ages $1 and up.",
      ],
      [/\b(USA|Translation|Sonoma County); (?=[A-Z][a-z]+ \d{1,2} - )/g, "$1. "],
      ["A two-wheeled journey across the landscape of America, and through the heart and mind of an artist.", "A two-wheeled journey across the landscape of America and through the heart and mind of an artist."],
      ["Story of a Korean family separated by the war.", "The story follows a Korean family separated by the war."],
      ["at the Palo Alto Art Center, and at other educational venues.", "at the Palo Alto Art Center and at other educational venues."],
      [
        "Titles can be borrowed from the Palo Alto City Library and through our Link+ system - click on the links above or search in our catalog for more information.",
        "Borrow the books from Palo Alto City Library or through Link+. Search the library catalog for more information.",
      ],
      ["Welcome to all experience levels. This will be a seated meditation session", "All experience levels are welcome. This is a seated meditation session"],
      [
        "Participants are encouraged to bring their own yoga mats and/or meditation cushions. Chairs are available for those who do not bring them.",
        "Consider bringing a yoga mat, a meditation cushion, or both. If you bring neither, you can use a chair.",
      ],
      [
        "You can learn more about Phuong here and can watch her meditation videos on the library's YouTube channel here.",
        "See the library's event page to learn more about Phuong and find her videos on the library's YouTube channel.",
      ],
      [
        "Join established local yoga teacher Patricia Becker as she takes us through exercises to loosen joints, improve flexibility, improve cognition, and increase strength in Rinconada Library's Embarcadero Room.",
        "Join local yoga teacher Patricia Becker in Rinconada Library's Embarcadero Room for exercises to loosen joints, improve flexibility and cognition, and build strength.",
      ],
      ["Registration isn't needed but means you will receive an email reminder.", "Registration is optional. If you register, you'll receive an email reminder."],
      [/\bpom (poms?)\b/g, "pom-$1"],
      [
        /English as a Second Language \(ESL\) \/ Learn English: Beyond the Basics is an in-person (\d+)-week class with lessons on English grammar, pronunciation, and idioms\./g,
        "The $1-week, in-person English as a Second Language (ESL) class covers grammar, pronunciation, and idioms.",
      ],
      [
        "It is for adult (18 years and older) intermediate and advanced English learners who can have a conversation in English and want to improve their pronunciation and understanding.",
        "The class is for intermediate and advanced English learners ages 18 and older who can have a conversation in English and want to improve their pronunciation and understanding.",
      ],
      [
        /To register for the entire (\d+)-week series, please include your email address and make sure it is entered correctly\. Please register only once for the entire series\./g,
        "Register once for the full $1-week series and double-check your email address.",
      ],
      ["No partner needed and beginners welcome!", "Beginners are welcome, and you don't need a partner."],
      [
        "You are welcome to practice before and after by checking out their special playlist for this class.",
        "Use the class playlist to practice before or after the session.",
      ],
      [
        "If you register, you will get an email reminder for the program including a link to the class playlist to practice.",
        "If you register, you'll get a reminder email with a link to the class playlist for practice.",
      ],
      ["Staff is available to help with a variety of tech questions including:", "Staff can help with a variety of tech questions, including:"],
      [
        "Staff can help with a variety of tech questions, including: Learning to use Libby and/or Hoopla; Accessing library databases and services; Downloading and streaming content; Navigating the City of Palo Alto Library website; Downloading and using the new PACL app; Wi-Fi connection; Printing; Creating an email account; Basic computer skills; Installing and using common apps; And more…",
        "Staff can show you how to use Libby or Hoopla, access library databases and services, download and stream content, navigate the City of Palo Alto Library website, and download and use the new PACL app. They can also help with Wi-Fi, printing, setting up an email account, basic computer skills, and installing and using common apps.",
      ],
      [
        "Register This class run by Silicon Valley Bicycle Coalition (SVBC) in collaboration with Valley Transportation Authority (VTA) is provided to the public for at no cost with funding from 2016 Measure B courtesy of VTA.",
        "Register through the event listing. Silicon Valley Bicycle Coalition (SVBC) runs this free public class in collaboration with Valley Transportation Authority (VTA), with funding from VTA's 2016 Measure B.",
      ],
      // The finals study room's schedule arrives flattened into a paragraph.
      [/\b((?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) \d{1,2}\/\d{1,2})\s*-\s*(\d{1,2}:\d{2} [AP]M)\s*-\s*(\d{1,2}:\d{2} [AP]M)(?= [A-Z]|$)/g, "$1 from $2 to $3."],
      [/\b((?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) \d{1,2}\/\d{1,2})\s*-\s*not available(?= [A-Z]|$)/g, "The room is unavailable on $1."],
      ["The Midtown Room will only be opened for teens.", "The Midtown Room will be open to teens only."],
      [/\b((?:Thursday|Saturday), December \d{1,2}: )NOT Available\b/gi, "$1unavailable"],
      [/\b((?:Sunday|Thursday), December \d{1,2}: \d{1,2}:\d{2}) PM-(\d{1,2}:\d{2} pm)\b/gi, "$1-$2"],
      [/(Sunday, December \d{1,2}: \d{1,2}:\d{2}-\d{1,2}:\d{2} pm)\. (?=Monday, December )/gi, "$1; "],
      ["This study space is only available for Teens.", "This study space is open to teens only."],
      [
        /Join us at the (Rinconada Library|Mitchell Park Library) for some extra study space \(and snacks!\) in the (Embarcadero Room|Midtown Room \(first floor\)): (.+?)(?= This study space is open to teens only\.)/g,
        (_match, library, room, schedule) => {
          const hours = schedule
            .replace(/\b(\d{1,2}:\d{2})-(\d{1,2}:\d{2}) pm\b/gi, "$1–$2 PM")
            .replace("Saturday, December 12: 12-5:45;", "Saturday, December 12: 12–5:45 PM;")
            .replaceAll("; ", ". ");
          return `Join us in ${library}'s ${room} for extra study space and snacks. ${hours}`;
        },
      ],
      ["will dive into the inspirations behind the book, explore how art and science collide, and dive into a fun, hands-on workshop", "will share what inspired the book, explore how art and science come together, and lead a hands-on workshop"],
      [/Registration closes on the (\d+(?:st|nd|rd|th)) week of class; Registrants who do not the (\d+(?:st|nd|rd|th)) class may be unregistered, If/g, "Registration closes in the $1 week of class. Registrants who do not attend the $2 class may be unregistered. If"],
      [/Registrants who do not attend the (\d+(?:st|nd|rd|th)) class may be unregistered\./g, "You may lose your spot if you miss the $1 class."],
      [/Please note: (You may lose your spot if you miss the \d+(?:st|nd|rd|th) class\.)/g, "$1"],
      [
        /(\b[\w.%+-]+@[\w.-]+\.[a-z]{2,}); Registration closes on the (\d+(?:st|nd|rd|th)) week of class\./gi,
        "$1. Registration closes in the $2 week.",
      ],
      [/(?:Please note: )?Registration closes (?:in|on) the (\d+(?:st|nd|rd|th)) week of class\./g, "Registration closes in the $1 week."],
      ["; Registrants who do not attend by", "; registrants who do not attend by"],
      [". *A detailed list of readings for each meeting", ". A detailed list of readings for each meeting"],
      [" * Unfortunately, helping you fix damaged hardware or software", " Unfortunately, helping you fix damaged hardware or software"],
      [" *This event will be held in the ", " This event will be held in the "],
      [
        "Unfortunately, helping you fix damaged hardware or software is not within our scope.",
        "Drop-in help excludes repairs to damaged hardware or software.",
      ],
      [
        "Our staff is only available to support very basic projects. Please keep in mind Open Sewing Studio is limited to 1.5 hours.",
        "Staff can help with very basic projects only. Open Sewing Studio sessions are limited to 1.5 hours.",
      ],
      [
        "invasion of Panama; the events which led to it; the excessive force used; the enormity of the death and destruction; and the devastating aftermath.",
        "invasion of Panama, including the events that led to it, the excessive force used, the enormity of the death and destruction, and the devastating aftermath.",
      ],
      [
        ", presenting a view of the invasion which widely differs from that portrayed by the U.S. media and exposes how",
        " and presents a view of the invasion that differs widely from the one portrayed by the U.S. media. The film also exposes how",
      ],
      [/\bincluding Kqed\b/g, "including KQED"],
      ["but national PBS, however, has refused", "but national PBS has refused"],
      ["Registration is not required, but means you will receive", "Registration is not required, but registering means you will receive"],
      ["never before seen footage", "never-before-seen footage"],
      ["It is impossible to leave the pleasant life", "It is impossible to live the pleasant life"],
      ["Registration is not required but you will receive", "Registration is not required, but you will receive"],
      ["In this workshop folks will make", "In this workshop, folks will make"],
      ["We will be only hand sewing in this workshop.", "We will only be hand sewing in this workshop."],
      ["Workshop suitable for the advanced beginner, intermediate, or advanced sewist.", "The workshop is suitable for the advanced beginner, intermediate, or advanced sewist."],
      ["The Silvermans are Gotham (IFP) Documentary Lab Fellows, CNN/Film Independent Episodic Lab Fellows.", "The Silvermans are Gotham (IFP) Documentary Lab Fellows and CNN/Film Independent Episodic Lab Fellows."],
      ["Join us at the Mitchell Park Community Center, as we celebrate Diwali! Enjoy fun activities for all ages including:", "Join us at the Mitchell Park Community Center as we celebrate Diwali! Enjoy fun activities for all ages:"],
      ["founded in 2016 by international Kathak artist, Farah Yasmeen Shaikh, exemplifies", "founded in 2016 by international Kathak artist Farah Yasmeen Shaikh, exemplifies"],
      ["children engage in problem solving, teamwork, self-confidence, and creativity!", "children practice problem solving and teamwork while developing self-confidence and creativity!"],
      [
        "We have the LEGOs! Bring your imagination and build something fun! LEGOs will stay at the library, so be sure to snap a pic of your creation!",
        "Build with the library's LEGO bricks. Take a photo of your creation before you leave it at the library.",
      ],
      ["playing with LEGOs supports early childhood development because children practice problem solving", "playing with LEGO bricks supports early childhood development because children practice problem-solving"],
      [
        "participants will draw together with pencils for 5, 4, 3, 2, and 1 minute—and sometimes even 30 seconds.",
        "participants will draw together with pencils for 5 minutes, then 4, 3, and 2 minutes, and finally 1 minute. Some rounds last just 30 seconds.",
      ],
      ["try different pencil pressure, movement, and speed", "vary their pencil pressure, movements, and speed"],
      ["The timing will be repeated about three times.", "The group will repeat the sequence about three times."],
      [/Duration: (60|90) minutes$/g, "Duration: $1 minutes."],
      ["Note: Teens and Adults only. Use of", "Note: Teens and adults only. Use of"],
      [
        PALO_ALTO_MACHINE_AVAILABILITY,
        "Sewing machines are limited and available on a first-come, first-served basis.",
      ],
      ["and beyond. Keep on hand all", "and beyond. Keep them on hand all"],
      ["کتاب‌های کودک، آناهیتا تمدن ، به ما بپیوندیددر این برنامه با", "کتاب‌های کودک، آناهیتا تمدن، به ما بپیوندید. در این برنامه با"],
      ["library for our drop in tech help Tuesday", "library for our drop-in tech help Tuesday"],
      ["en la Hora Cuentos Bilingüe en", "en la Hora de Cuentos Bilingüe en"],
      ["con movimiento en Español e Inglés. Jueves de 10:30-11", "con movimiento en español e inglés. Jueves de 10:30-11"],
      ["In this workshop folks will learn", "In this workshop, folks will learn"],
      ["folks will learn how to make a festive holiday placemat to decorate your home for the holidays.", "folks will learn how to make a festive holiday placemat to decorate their homes for the holidays."],
      ["You should know how to: thread the machine, fill the bobbin, use the backstitch, and understand the various other parts/functions of the sewing machine.", "You should know how to thread the machine, fill the bobbin, and use the backstitch, and you should understand the various other parts and functions of the sewing machine."],
      ["Writers resumes for their fourth year on", "Writers resumes for its fourth year on"],
      [
        "California Writers Club-San Francisco Peninsula Branch members share their expertise on writing, editing, " +
          "marketing, publishing and more. Writers Helping Writers resumes for its fourth year on the third Thursday of these " +
          "months: October 15; January 21; March 18; May 20.",
        "Members of the San Francisco Peninsula Branch of the California Writers Club share their expertise on writing, " +
          "editing, marketing, publishing, and related topics. Writers Helping Writers returns for a fourth year, with " +
          "sessions on October 15, January 21, March 18, and May 20. Each session is on the third Thursday of the month.",
      ],
      ["performance with musician and storyteller, Kirk Waller!", "performance with musician and storyteller Kirk Waller!"],
      ["Come join teen-led group NeuroSphere!", "Come join the teen-led group NeuroSphere!"],
      [
        "This session will dive into the basics of brain function, fun activities to test your brainpower, and an introduction to future career opportunities.",
        "Learn the basics of how the brain works, test your brainpower with hands-on activities, and hear about career opportunities.",
      ],
      [/Questions\? Email neurosphereyouth@gmail\.com$/g, "Questions? Email neurosphereyouth@gmail.com."],
      ["the consequences of which continues to reverberate today.", "the consequences of which continue to reverberate today."],
      ["Many local affiliates of PBS have broadcast the film but national PBS, however, has refused", "Many local affiliates of PBS have broadcast the film, but national PBS has refused"],
      ["Charles Rangel (D-NY.),", "Charles Rangel (D-NY),"],
      ["Danièle Archambault, Ph. D. (Linguistics)", "Danièle Archambault, Ph.D. (Linguistics)"],
      ["Appointments are limited to a single two-hour appointment per week per person.", "Each person can book one two-hour appointment per week."],
      [
        /How to Access: Check the Vintage Media Lab page\. If appointments are still available for the month, click the (Book@(?:Mitchell Park|Rinconada)) button near the top of the page\. Otherwise, check back on the first Monday of the month for another chance to sign up\. Each appointment includes a skilled volunteer or staff person to assist you\./g,
        "To book, check the Vintage Media Lab page. If appointments are available for the month, select $1 near the top of the page. Otherwise, check back on the first Monday of the month. A skilled volunteer or staff member will be there to help during each appointment.",
      ],
      [
        "Because space and time in the Vintage Media Lab are limited, we appreciate your cooperation in regard to equipment, storage and cleanliness.",
        "Space and time in the Vintage Media Lab are limited. Please be considerate when using lab equipment and storage, and keep the space clean.",
      ],
      // The lab recommends a laptop and lists storage options for different equipment.
      // https://library.cityofpaloalto.org/vintage-media-lab/
      [
        "What to Bring: Laptop; SD Card, Memory Card; USB Drive, Flash Drive or Memory Stick; External Hard Drive; Your Vintage Media!",
        "Bring your vintage media and a way to save your files, such as an SD card, a USB drive, or an external drive. The library recommends bringing a laptop.",
      ],
      [
        "Here are links to a few videos from Nathan's YouTube channel to put you in the mood: The Vision by Rob Reich, May 2025; Comes Love, October 2022; House of the Rising Sun, December 2024.",
        "Nathan's YouTube channel has recordings of The Vision by Rob Reich (May 2025), Comes Love (October 2022), and House of the Rising Sun (December 2024).",
      ],
      [
        "No need to register, but registering means you will receive a reminder email the day before.",
        "Registration is optional. Sign up to get a reminder email the day before.",
      ],
      [
        "(You don't have to register but doing so means you'll receive a reminder email the day before.)",
        "Registration is optional. Sign up to get a reminder email the day before.",
      ],
      [
        "Thursdays from 10:30-11 AM. Storytime may be held",
        "Thursdays from 10:30 to 11 AM. Storytime may be held",
      ],
      [
        "Jueves de 10:30-11 AM. La Hora de Cuentos",
        "Los jueves de 10:30 a 11 AM. La Hora de Cuentos",
      ],
      [
        "Our quizzes take place from 2-6 PM",
        "Our quizzes take place from 2 to 6 PM",
      ],
      [
        /,? at Mitchell Park Library, Palo Alto\. It is free and open to everyone\./g,
        " at Mitchell Park Library in Palo Alto. The quizzes are free and open to everyone.",
      ],
      [
        "Join the Bay Area Quiz Club for fun trivia and friendly competition! Bay Area Quiz Club (BAQC) is a volunteer-run organization. " +
          "We aim to have fun and enjoy quizzing in a friendly, inclusive environment. The focus of the club is to build a community around in-person quizzing in the Bay Area. " +
          "Our quizzes take place from ",
        "The volunteer-run Bay Area Quiz Club (BAQC) brings people together for in-person trivia and friendly competition. Quizzes run from ",
      ],
      [
        "The group meets every 1st Saturday from 10 AM–6 PM.",
        "The group meets every 1st Saturday from 10 AM to 6 PM.",
      ],
      [
        "Pageturners read widely, from nonfiction like Palo Alto: A History of California, Capitalism, and the World by Malcolm " +
          "Harris to fiction like James by Percival Everett to biography like The Worlds I See: Curiosity, Exploration, and Discovery " +
          "at the Dawn of AI by Fei-Fei Li and graphic novels like The Best We Could Do by Thi Bui.",
        "The Pageturners book group reads nonfiction such as Malcolm Harris's Palo Alto: A History of California, Capitalism, and " +
          "the World. Its fiction picks include Percival Everett's James. Members also read biographies like Fei-Fei Li's The Worlds I " +
          "See: Curiosity, Exploration, and Discovery at the Dawn of AI and graphic novels like Thi Bui's The Best We Could Do.",
      ],
      [
        "Members of Pen & Pipette, a nonprofit publisher for children's books run entirely by high school students, will share what " +
          "inspired the book, explore how art and science come together, and lead a hands-on workshop where you can experiment with " +
          "your own creative ideas.",
        "Pen & Pipette, a nonprofit publisher of children's books, is run entirely by high school students. Members will share what " +
          "inspired the book and explore how art and science come together. They'll also lead a hands-on workshop where you can try " +
          "out your own ideas.",
      ],
      [
        "In addition to being a great way to introduce the engineering and art concepts of STEAM, playing with LEGO bricks supports " +
          "early childhood development because children practice problem-solving and teamwork while developing self-confidence and " +
          "creativity!",
        "Building with LEGO bricks introduces young children to engineering and art, both part of STEAM. As they play, children " +
          "practice solving problems and working together while developing confidence and creativity.",
      ],
      ["the next generation of future scientists and innovators", "the next generation of scientists and innovators"],
      [
        /(?:Make sure to follow|Follow) us on YouTube for more stories, songs and rhymes, including a playlist of all of our favorite songs to sing!/g,
        "Follow us on YouTube for more stories, songs, and rhymes, including a playlist of our favorite songs.",
      ],
      [
        /Join Librarian Juliana on Saturdays from (\d{1,2}:\d{2} to \d{1,2}(?::\d{2})? [AP]M) at Mitchell Park Library for Family Storytime! Come sing, rhyme, and read stories with us!/g,
        "Join librarian Juliana for Family Storytime at Mitchell Park Library on Saturdays from $1. Sing, share rhymes, and read stories together.",
      ],
      [
        /Join Señorita Juliana for Bilingual Family Storytime at the College Terrace Library! Enjoy stories, songs, rhymes, and movement activities in Spanish and English\. Thursdays from (\d{1,2}:\d{2} to \d{1,2}(?::\d{2})? [AP]M)\./g,
        "Join Señorita Juliana for Bilingual Family Storytime at College Terrace Library on Thursdays from $1. " +
          "Enjoy stories, songs, rhymes, and movement activities in Spanish and English.",
      ],
      [
        /(Sing, share rhymes, and read stories together\.|Storytime may be held indoors or outdoors depending on the weather\.) Follow us on YouTube for more stories, songs, and rhymes, including a playlist of our (favorites|favorite songs)[!.]/g,
        "$1 The library's YouTube channel offers more stories, songs, and rhymes, including a playlist of $2.",
      ],
      [
        /¡Participa con la Señorita Juliana en la Hora de Cuentos Bilingüe en la Biblioteca College Terrace! Disfruta de cuentos, canciones, rimas y actividades con movimiento en español e inglés\. Los jueves de (\d{1,2}:\d{2} a \d{1,2}(?::\d{2})?) AM\./g,
        "La señorita Juliana dirige la Hora de Cuentos Bilingüe en la Biblioteca College Terrace los jueves de $1 a.m. " +
          "Disfruta de cuentos, canciones, rimas y actividades de movimiento en español e inglés.",
      ],
      [
        "¡Síguenos en YouTube para ver más cuentos, canciones y rimas, incluyendo una lista de reproducción con nuestros favoritos!",
        "La biblioteca ofrece más cuentos, canciones y rimas en su canal de YouTube, donde también comparte una lista de reproducción " +
          "con sus favoritos.",
      ],
      [
        "Join us at the library for Year of Letters, a heartwarming program where people come together to create and send greeting cards! " +
          "Whether you want to brighten someone's day, share a special message, or simply enjoy the art of card making, this is the " +
          "perfect space to express yourself. Come craft beautiful, handmade cards, meet fellow card makers, and celebrate the timeless " +
          "joy of thoughtful communication. No experience needed. We'll have all the supplies on hand; just bring your creativity and " +
          "a warm heart! Drop by and be part of a year filled with kindness, connection, and handwritten love. Let's make every letter count!",
        "Drop by the library for Year of Letters. Meet other card makers and create a greeting card to send with a handwritten message. " +
          "No experience is needed. The library provides all the supplies.",
      ],
      [/(\d{4})-(\d{4}) titles: (?=[A-Z][a-z]+ \d{1,2} - )/g, "$1–$2 titles: "],
      [/\((\d{4})\) (\d+) pages\./g, "($1, $2 pages)."],
      [
        "The Winter of the Cartoonist by Paco Roca (author) and Andrea Rosenberg (translator)",
        "The Winter of the Cartoonist by Paco Roca, translated by Andrea Rosenberg",
      ],
      [
        "Illegal: A Graphic Novel by Eoin Colfer (Author), Andrew Donkin (Author), Giovanni Rigano (Illustrator)",
        "Illegal: A Graphic Novel by Eoin Colfer and Andrew Donkin, illustrated by Giovanni Rigano",
      ],
      [
        "All craft materials will be provided. Children ages three and up, along with their adult caregivers, are invited to participate. Materials will be available while supplies last.",
        "Children ages three and up can take part with their adult caregivers. All craft materials will be provided while supplies last.",
      ],
      // The library flattens the club's reading list into one paragraph. Keep the edition and page count with each title.
      [
        /(Ginseng Roots: A Memoir by Craig Thompson \(\d{4}, \d+ pages)\)\. Nonfiction\. USA\./g,
        "$1, nonfiction, USA).",
      ],
      [
        /(translated by Andrea Rosenberg \(\d{4}, \d+ pages)\)\. Historical nonfiction\. Spain\. Translation\./g,
        "$1, historical nonfiction, Spain).",
      ],
      [
        "Fiction. Coming-of-age story of young women. Stewart grew up",
        "This novel follows young women as they come of age. Stewart grew up",
      ],
      [
        "pages). Nonfiction. Julia Wertz lives in Sonoma County.",
        "pages, nonfiction). Julia Wertz lives in Sonoma County.",
      ],
      [
        "Queer romance graphic novel set in France. Fiction. James Albon is from Scotland.",
        "This graphic novel tells a queer love story set in France. James Albon is from Scotland.",
      ],
      [
        "Fiction, based on real events. It explores the current plight of undocumented immigrants.",
        "Based on real events, this novel explores the challenges undocumented immigrants face today.",
      ],
      [
        /pages\)\. Historical nonfiction\. The book explores the infamous Salem witch trials and the long shadows they cast more than (\d+) years later\. USA\./g,
        "pages, historical nonfiction, USA). The book explores the Salem witch trials and their impact more than $1 years later.",
      ],
      [
        "Fiction, based on real events. The story follows a Korean family separated by the war. Translation.",
        "This translated novel is based on real events and follows a Korean family separated by the war.",
      ],
      [
        "pages). Nonfiction. A two-wheeled journey across the landscape of America and through the heart and mind of an artist. USA.",
        "pages, nonfiction, USA). A bike trip across America takes readers into the heart and mind of an artist.",
      ],
      [
        "Meetings are held in person in the Midtown Room at Mitchell Park Library and facilitated by Danièle Archambault. Danièle " +
          "Archambault, Ph.D. (Linguistics), is a researcher, author, and educator who is interested in comics as a way to document a " +
          "society's cultural and linguistic landscape.",
        "The club meets in person in the Midtown Room at Mitchell Park Library. Danièle Archambault, Ph.D. (Linguistics), " +
          "leads the discussions. She is a researcher, author, and educator interested in how comics document a society's culture and " +
          "language.",
      ],
      [
        /Stuck with a technology question\? Need help with an ongoing issue or learning something new\? Stop by the Rinconada branch library for our drop-in tech help ((?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day mornings)\./g,
        "Drop in at Rinconada Library on $1 to get help with a tech issue or learn something new.",
      ],
      [
        "Staff can show you how to use Libby or Hoopla, access library databases and services, download and stream content, navigate the " +
          "City of Palo Alto Library website, and download and use the new PACL app. They can also help with Wi-Fi, printing, setting up an " +
          "email account, basic computer skills, and installing and using common apps.",
        "Staff can show you how to use Libby or Hoopla, access library databases and services, and download and stream content. Learn how " +
          "to navigate the City of Palo Alto Library website and download and use the new PACL app. You can also get help with Wi-Fi, " +
          "printing, email setup, basic computer skills, and installing and using common apps.",
      ],
      [
        "The registration form will be posted here in ",
        "The library will post the registration form on its event page in ",
      ],
      [
        "Through demos, interactive learning, and hands-on challenges, students will practice asking questions, making predictions, " +
          "testing ideas, and discovering how scientific concepts connect to the world around them.",
        "Through demonstrations and hands-on challenges, students ask questions, make predictions, and test ideas. They'll see how " +
          "science applies to everyday life.",
      ],
      [
        "We believe that STEM is about understanding why things work and applying that understanding for deeper exploration. Our " +
          "workshops encourage students to think creatively, experiment freely, and learn through hands-on exploration. Learn more about us " +
          "here: ",
        "The workshops encourage students to experiment, think creatively, and figure out why things work. Learn more at ",
      ],
      [
        "Are you an adult learning English? Join us for a casual gathering with fellow English learners where you can play games, make " +
          "holiday cards, learn about American winter traditions, and enjoy holiday music!",
        "Practice English with other adults at a casual holiday gathering. Play games, make holiday cards, learn about American winter " +
          "traditions, and enjoy holiday music.",
      ],
      [
        "Join us for an afternoon of author presentations—from nonfiction and fiction writers to poets. Participants will have table " +
          "space to display and sell their books, as well as the opportunity to connect with practicing and aspiring writers to discuss " +
          "their craft. Whether you're a reader, writer, or simply a lover of books, this event offers the perfect opportunity to discover " +
          "new voices, gain insights into writing and publishing, and celebrate local literary talent.",
        "Hear from poets and writers of fiction and nonfiction at this afternoon book fair. Discover local authors and learn about " +
          "writing and publishing. Participants can display and sell their books at tables and discuss their craft with fellow writers and " +
          "aspiring authors.",
      ],
      [/(^|[.!?] )Attendee limit is (\d+) people per session\./g, "$1Each session is limited to $2 people."],
      [
        "Dave Rocha Jazz Trio returns for a children's concert! Adventures in Jazz is a musical program that is fun, " +
          "entertaining, and educational. Performed by talented and experienced jazz musicians, our show opens wide the doors of " +
          "jazz music to young minds. For many, this will be their very first exposure to jazz music. We have performed for more " +
          "than 15,000 students throughout the greater San Francisco Bay Area. Please join us for this enchanting concert.",
        "The Dave Rocha Jazz Trio returns for a children's concert. Many young listeners will hear jazz for the first time at " +
          "\"Adventures in Jazz.\" The trio has performed for more than 15,000 students across the greater San Francisco Bay Area.",
      ],
      [
        "In this weekly class, participants will learn the basic principles and the philosophy behind Tai Chi, gaining " +
          "flexibility and a better sense of balance through slow, gentle movement.",
        "In this weekly class, you'll learn the basic principles and philosophy of Tai Chi. You'll practice slow, gentle " +
          "movements to improve your flexibility and balance.",
      ],
      [
        "This class is free and open to beginners as well as those who have previous Tai Chi experience. People of all ages " +
          "are welcome. You must sign in upon arrival.",
        "This free class welcomes beginners and experienced Tai Chi students of all ages. You must sign in when you arrive.",
      ],
      [
        "This class will take place in the Mitchell Park Bowl. (In the event of rain, the class will move to the Midtown Room " +
          "inside the Mitchell Park Library.)",
        "The class meets at the Mitchell Park Bowl. If it rains, the class moves to the Midtown Room inside Mitchell Park " +
          "Library.",
      ],
      [
        "Learn how to navigate the City of Palo Alto Library website and download and use the new PACL app. You can also get help with " +
          "Wi-Fi, printing, email setup, basic computer skills, and installing and using common apps.",
        "Get help navigating the City of Palo Alto Library website or downloading and using the new PACL app. You can also ask about " +
          "Wi-Fi, printing, and email setup. Staff can walk you through computer basics, including how to install and use common apps.",
      ],
      [
        "It's the year of the goat! In this workshop, folks will make a felt goat for Lunar New Year. We will only be hand " +
          "sewing in this workshop.",
        "Celebrate the Year of the Goat by making a felt goat for Lunar New Year. You'll do all the sewing by hand.",
      ],
      [
        "In this hand sewing workshop, folks will learn how to make a flower pin that can be worn as a brooch or pinned to a " +
          "bag/backpack.",
        "Learn to sew a flower pin by hand. Wear it as a brooch or pin it to a bag or backpack.",
      ],
      [
        "Open to teens and adults only. The workshop is suitable for the advanced beginner, intermediate, or advanced " +
          "sewist. Knowledge of hand sewing and the sewing machine is required. You should know how to thread the machine, " +
          "fill the bobbin, and use the backstitch, and you should understand the various other parts and functions of the " +
          "sewing machine.",
        "Only teens and adults may attend. The workshop is suitable for advanced beginners and those with more sewing " +
          "experience. You must know how to sew by hand and use a sewing machine. You should be familiar with the machine's " +
          "parts and functions and know how to thread it, fill the bobbin, and backstitch.",
      ],
      [
        "Philosophy for Life: A friendly reading and discussion group at the library, exploring big ideas about how we live and what we value.",
        "This library reading group discusses how we live and what we value.",
      ],
      [
        "Open to adults, young adults and seniors. No background in philosophy required—just curiosity and a willingness to talk and listen.",
        "Adults, young adults, and seniors are welcome. No background in philosophy is required. Bring your curiosity and a " +
          "willingness to talk and listen.",
      ],
      [
        "We'll meet every first and third Sunday at the Rinconada Library",
        "We meet on the first and third Sundays of each month at Rinconada Library",
      ],
      [
        "A detailed list of readings for each meeting can be found on the library calendar under the date of the corresponding meeting.",
        "Find the reading list on the library calendar under the meeting date.",
      ],
      [
        /Also, if you need to cancel your registration, please do so by (\d{1,2}:\d{2} [AP]M) the ([A-Z][a-z]+day) before the meeting so people on the waitlist can be registered\./g,
        "If you can't attend, please cancel your registration by $1 on the $2 before the meeting so someone on the waitlist can " +
          "take your place.",
      ],
      [
        "Moderated by Natalia & Lottie, PACL staff.",
        "PACL staff members Natalia and Lottie moderate the discussion.",
      ],
      [
        /Literature: Living for Pleasure\. An Epicurean Guide to Life by Emily A\. Austin\. Chs\. (\d+) \(pp\. (\d+)-(\d+)\) and (\d+) \(pp\. (\d+)-(\d+)\)\. Some Questions to Discuss: In your opinion,/g,
        "The reading is from Emily A. Austin's \"Living for Pleasure: An Epicurean Guide to Life,\" chapters $1 (pp. $2–$3) and $4 " +
          "(pp. $5–$6). In your opinion,",
      ],
      [
        "which of Epicurus's ideas, if any, have not lost their currency and would be beneficial to our society? What needs to be " +
          "done to implement them? What challenges may their implementation face?",
        "which of Epicurus's ideas, if any, are still relevant and could benefit society? How could we put them into practice? What " +
          "challenges might we face?",
      ],
      [
        "Originally from Montreal, Quebec, she now lives in Palo Alto, where she is an artist in residence at the Cubberley Artist " +
          "Studio Program, a program of the City of Palo Alto.",
        "Originally from Montreal, Quebec, she now lives in Palo Alto. She is an artist in residence with the city's Cubberley " +
          "Artist Studio Program.",
      ],
      [
        "Ms. Archambault is a regular guest speaker on documenting culture and dialects through comics at various educational and " +
          "cultural institutions.",
        "Archambault regularly speaks at educational and cultural institutions about how comics document culture and dialects.",
      ],
      [
        "Local authors such as Mike Trigg, Susie Hara, and Olga Zilberbourg, along with visiting author Andrey Kurkov (Diary of an " +
          "Invasion), have attended our discussions and talked to us about their books and their writing. Join us the second Thursday " +
          "of the month in the Embarcadero Room.",
        "Local authors Mike Trigg, Susie Hara, and Olga Zilberbourg have joined the group to discuss their books and writing. So " +
          "has visiting author Andrey Kurkov, who wrote \"Diary of an Invasion.\" The group meets on the second Thursday of each month " +
          "in the Embarcadero Room.",
      ],
      [
        /The class is for intermediate and advanced English learners ages (\d+) and older who can have a conversation in English and want to improve their pronunciation and understanding\./g,
        "The class is for intermediate and advanced learners ages $1 and older. It's designed for people who can converse in " +
          "English and want to improve their pronunciation and comprehension.",
      ],
      // Lead with the age limit only when it still follows the posted schedule.
      [
        /^Teens, do you need a place to focus, recharge and get ready for finals\? Join us in (Rinconada Library's Embarcadero Room|Mitchell Park Library's Midtown Room \(first floor\)) for extra study space and snacks\. (.+?) This study space is open to teens only\. Wishing all of our teens the best of luck during finals season!/g,
        "The finals study space in $1 is open to teens only. Snacks are available. $2",
      ],
    ],
    blurb: [
      [
        "Sew a festive holiday placemat in this workshop for advanced beginner to advanced sewists.",
        "Learn to sew a holiday placemat. This workshop is for advanced beginners and those with more sewing experience.",
      ],
      [
        "Book a slot at Mitchell Park Library to digitize your old photographs, home movies, records, and cassettes.",
        "Mitchell Park Library offers appointments to digitize old photographs, home movies, records, and cassettes.",
      ],
      [
        /Build balloon-powered cars, investigate the physics that makes them go, and use what you learn to improve your designs in this workshop for ages (\d+)-(\d+)\./g,
        "Kids ages $1–$2 can build balloon-powered cars and use what they learn about physics to improve their designs.",
      ],
      ["Make colorful diffusion art with ink, water and coffee filters", "Make colorful diffusion art with ink, water, and coffee filters"],
      [
        "Build a robot hand that moves while kids work through a hands-on engineering and robotics project at the library's Saturday STEAM Lab.",
        "Kids can explore engineering and robotics by building a moving robot hand at the library's Saturday STEAM Lab.",
      ],
      PALO_ALTO_FREDERICK_FIFE_AUTHOR_EDIT,
      [
        "Hear Nathan's Fearless Five, a patron favorite group dressed in black, play a special 90-minute concert in the Embarcadero Room.",
        "Nathan's Fearless Five, a library favorite, returns dressed in black for a 90-minute concert in the Embarcadero Room.",
      ],
      [
        "Count down to noon with your little ones and watch a ball and bubble drop, no midnight bedtime required.",
        "Count down to noon with your little ones and watch the ball and bubble drop without staying up until midnight.",
      ],
      [
        "Stretch through chair exercises with local yoga teacher Patricia Becker, aimed at loosening joints and building flexibility, cognition, and strength.",
        "Join local yoga teacher Patricia Becker for chair exercises designed to loosen joints, improve flexibility and cognition, and build strength.",
      ],
      [/\bAnna Johnson(?=['’]s The Borrowed Life of Frederick Fife\b)/g, "Anna Johnston"],
      PALO_ALTO_DRIVE_YOUR_PLOW_EDIT,
      [
        "Join the Graphic Novel Book Club at Mitchell Park Library to discuss the group's latest pick, Thursday evenings.",
        "Discuss the club's latest graphic novel at Mitchell Park Library on Thursday evening.",
      ],
      [
        "Paint custom ornaments with paints and textured materials in a teen-led program run by ArtSEE Expression's Sharvi.",
        "Use paint and textured materials to design ornaments in a teen-led program with Sharvi from ArtSEE Expression.",
      ],
      [
        "Build whatever you imagine from the LEGOs at College Terrace Library in Palo Alto on Friday afternoons, then photograph your creation before leaving it behind.",
        "Build with LEGO bricks at Palo Alto's College Terrace Library on Friday afternoons. Take a photo of your creation before you leave it at the library.",
      ],
      [
        "Build whatever you imagine from the library's LEGOs on Tuesday afternoons, then snap a photo since creations stay at the library.",
        "Build with the library's LEGO bricks on Tuesday afternoons. Take a photo of your creation before you leave it at the library.",
      ],
      [
        "Play trivia with the volunteer-run Bay Area Quiz Club at Mitchell Park Library, where the focus is friendly competition in an inclusive group.",
        "Play trivia with the volunteer-run Bay Area Quiz Club at Mitchell Park Library. The club welcomes everyone and keeps the competition friendly.",
      ],
      PALO_ALTO_PHOTOGRAPHY_NAME_EDIT,
      [
        "Hear local author Raj Oza talk about writing Double Play on the Red Line and how he came to write the novel.",
        "Hear local author Raj Oza discuss how he came to write Double Play on the Red Line.",
      ],
      [
        "Watch the PBS documentary Zora Neale Hurston: Claiming Space, a film about the acclaimed American author, on a library screening.",
        "Watch the PBS documentary Zora Neale Hurston: Claiming a Space at a library screening. The film explores how Hurston's work as an anthropologist informed her writing.",
      ],
      [/\bpom (poms?)\b/g, "pom-$1"],
      [
        "Make a snow person from dough, then dress it up with felt, pipe cleaners, ribbons, and other materials, for kids ages 4 to 11.",
        "Kids ages 4 to 11 can make a snow person from dough and dress it up with felt, pipe cleaners, ribbons, and other materials.",
      ],
      ["Study for finals in the Midtown Room at Mitchell Park Library, a teen study space for focus and recharging.", "Teens can use the Midtown Room at Mitchell Park Library to study for finals and take a break."],
      [
        "Study for finals at Mitchell Park Library, where teens get extra space to focus and recharge, with snacks mentioned.",
        "Mitchell Park Library has extra study space and snacks for teens preparing for finals.",
      ],
      [
        "Study for finals at Rinconada Library's extra teen study space, where the event description promises a place to focus and recharge.",
        "Study for finals in the teen study space at Rinconada Library.",
      ],
      ...[
        "Study for finals at Rinconada Library's extra teen study space, a spot to focus and recharge with snacks on offer.",
        "Settle in at Rinconada Library's teen finals study space to focus, recharge, and grab a snack while you prep.",
        "Bring your finals prep to Rinconada Library's teen study space, set up for focusing and recharging, with snacks mentioned.",
        "Get focused at Rinconada Library's teen finals study space, a place to recharge and study with snacks on hand.",
        "Study alongside other teens at Rinconada Library's finals study space, with room to focus, recharge, and snack.",
      ].map(before => [before, "Teens can study for finals and have a snack at Rinconada Library."]),
      ["Sing songs, rhymes, and movement activities in", "Sing songs and rhymes, and join movement activities in"],
      ["and join movement activities in", "and join in movement activities in"],
      [
        "Sing songs and rhymes, and join in movement activities in Spanish and English with Señorita Juliana at Bilingual Family Storytime.",
        "Join Señorita Juliana for stories, songs, rhymes, and movement in Spanish and English.",
      ],
      ["Join friendly trivia competition run by", "Join a friendly trivia competition run by"],
      ["Kent to international music, no partner or", "Kent to international music; no partner or"],
      [
        "Learn line dancing steps with Sandy and Kent to international music; no partner or experience needed.",
        "Learn line dancing steps to international music with Sandy and Kent. You don't need a partner or any experience.",
      ],
      ["Watch dry ice turn solid to gas", "Watch dry ice turn from solid to gas"],
      [
        "Draw with pencils in timed rounds of 5, 4, 3, 2, and 1 minute, in a one-hour figure-drawing workshop.",
        "Practice figure drawing with pencils in this one-hour workshop. Sketch for 5 minutes, then 4, 3, and 2 minutes, and finally 1 minute.",
      ],
      [
        "Sit for guided sitting and releasing meditation with Phuong Pham, then join a group sharing and Q&A session.",
        "Join Phuong Pham for guided sitting and releasing meditation, followed by group sharing and Q&A.",
      ],
      [
        "Bring your technology questions or ongoing device problems to Rinconada Library for drop-in help on Tuesday mornings.",
        "Bring your technology questions to Rinconada Library for drop-in help on Tuesday mornings.",
      ],
      [
        "Hear author Anahita Tamaddon read her book Yalda Night and make a Yalda-inspired paper craft.",
        "Author Anahita Tamaddon reads her book \"Yalda Night.\" Children can make a paper craft inspired by the celebration.",
      ],
      [
        /Join a monthly discussion of a group-chosen graphic novel at Mitchell Park Library, open to readers age (\d+) and up\./g,
        "Readers ages $1 and up can meet monthly at Mitchell Park Library to discuss a graphic novel the group chooses.",
      ],
      [
        /Sit for a guided (\d+)-minute meditation led by Sara, open to every experience level\./g,
        "Sara guides a $1-minute seated meditation. All experience levels are welcome.",
      ],
      [
        "Settle in at a table with other teens to study for finals, with snacks on hand during the session.",
        "Teens can share a table to study for finals. Snacks are available.",
      ],
      [
        "Hear children's author Anahita Tamaddon read her book Yalda Night! aloud at a Yalda celebration for families.",
        "At this family celebration, children's author Anahita Tamaddon reads her book \"Yalda Night!\"",
      ],
      [
        /Join a monthly discussion of a group-chosen graphic novel with fellow readers age (\d+) and up\./g,
        PALO_ALTO_GRAPHIC_NOVEL_BLURB,
      ],
      [
        /Talk through a group-selected graphic novel with other readers age (\d+) and up at this monthly book club\./g,
        PALO_ALTO_GRAPHIC_NOVEL_BLURB,
      ],
      [
        /Discuss a group-picked graphic novel for Women's History Month with fellow readers age (\d+) and up\./g,
        "Readers ages $1 and up can discuss the graphic novel the group chose for Women's History Month.",
      ],
      [
        /Share your take on a graphic novel the group chose, in a monthly discussion for readers age (\d+) and up\./g,
        PALO_ALTO_GRAPHIC_NOVEL_BLURB,
      ],
      [
        "Watch a live astronomy show in the Treetop Room, using planetarium software to see the night sky as it appears over Palo Alto.",
        "Watch a live astronomy presentation in the Treetop Room. Planetarium software recreates the night sky over Palo Alto.",
      ],
      [
        "Bring your sewing project and use the library's machines and space, or learn the basics as a beginner.",
        "Bring a project to work on in the library's sewing studio, or learn to use a sewing machine.",
      ],
      [
        "Sing, listen, and move along with Señorita Juliana at a Valentine's-themed storytime with stories, songs, and rhymes in Spanish " +
          "and English.",
        "Celebrate Valentine's Day with Señorita Juliana at storytime. Sing, move, and enjoy stories and rhymes in Spanish and English.",
      ],
      [
        "Hear California Writers Club members share advice on writing, editing, marketing and publishing at this Thursday evening session.",
        "On Thursday evening, California Writers Club members share advice on writing, editing, marketing, and publishing.",
      ],
      [
        "Sing, rhyme, and hear stories with Librarian Juliana at a half-hour Saturday family storytime with a Women's History Month theme.",
        "Celebrate Women's History Month with Librarian Juliana at Saturday's half-hour family storytime. Sing, share rhymes, and listen " +
          "to stories.",
      ],
      [
        "Learn line dancing steps to international music in a family-friendly class where beginners are welcome and no partner is needed.",
        "Try line dancing to international music in a family-friendly class. Beginners are welcome, and you don't need a partner.",
      ],
      [
        "Hear author presentations from fiction and nonfiction writers and poets, then browse tables where participants sell their books " +
          "and talk craft.",
        "Hear from poets and writers of fiction and nonfiction. Browse the book tables and talk with local authors about writing.",
      ],
      [
        "Hear California Writers Club members talk through writing, editing, marketing, and publishing, drawing on their own " +
          "experience on Thursday evenings.",
        "On Thursday evening, California Writers Club members share what they've learned about writing, editing, marketing, and " +
          "publishing.",
      ],
      [
        "Play games, make holiday cards, and learn about American winter traditions with other adult English learners while " +
          "holiday music plays.",
        "Practice English with other adults as you play games, make holiday cards, listen to holiday music, and learn about " +
          "American winter traditions.",
      ],
      [
        "Hear author presentations from fiction and nonfiction writers and poets, then browse books on display and talk craft with " +
          "writers at their tables.",
        "Hear from poets and writers of fiction and nonfiction. Browse their books and talk with the authors about writing.",
      ],
      [
        "Meet the authors behind The Brave Fuzzy and learn how creative writing and science can blend together in an interactive " +
          "talk.",
        "Meet the authors of \"The Brave Fuzzy\" at an interactive talk about how science and creative writing come together.",
      ],
      [
        /Practice English grammar, pronunciation, and idioms in an in-person (\d+)-week class at Mitchell Park Library on Friday afternoons\./g,
        "Practice English grammar, pronunciation, and idioms in this $1-week class. It meets in person at Mitchell Park Library on Friday " +
          "afternoons.",
      ],
      [
        "Hand sew a flower pin you can wear as a brooch or clip to a backpack, in a workshop for teens and adults.",
        "Teens and adults can hand-sew a flower pin to wear as a brooch or attach to a backpack.",
      ],
    ],
  },
  "Campbell Recreation": {
    description: [
      [
        /^The (\d+(?:st|nd|rd|th)) annual run and walk follows the Los Gatos Creek Trail\./g,
        "The $1 annual event takes runners and walkers along the Los Gatos Creek Trail.",
      ],
      [
        /(The Kids' Dash starts at [\d:]+ [AP]M, the \d+K at [\d:]+ [AP]M) and (the \d+K at [\d:]+ [AP]M\.)/g,
        "$1, and $2",
      ],
    ],
    blurb: [
      [
        /Drop off kids ages (\d+)-(\d+) for an evening of crafts, games and a pizza dinner with fruit and dessert\./g,
        "Drop off kids ages $1–$2 for an evening of crafts, games, and a pizza dinner with fruit and dessert.",
      ],
      [
        /Drop off kids ages (\d+)-(\d+) for holiday crafts and games led by Campbell Recreation day camp leaders; pack a lunch and water bottle\./g,
        "Drop off kids ages $1–$2 for holiday crafts and games led by Campbell Recreation day camp leaders. Pack a lunch and a water bottle.",
      ],
      [
        /Run or walk the (\d+(?:st|nd|rd|th)) annual Valentine Fun Run along the Los Gatos Creek Trail, with a Kids' Dash, (\d+K) and (\d+K)\./g,
        "Run or walk along the Los Gatos Creek Trail at the $1 annual Valentine Fun Run. Events include a Kids' Dash, a $2, and a $3.",
      ],
    ],
  },
  "City of Campbell": {
    description: [
      ["brings dreams into reality for audiences of all ages", "brings dreams to life for audiences of all ages"],
      [
        "You have never experienced a Winter quite like this!",
        "You have never experienced a winter quite like this!",
      ],
    ],
  },
  "City of Cupertino": {
    title: [
      [/^Big Bunny 5K and Kids Fun Run$/g, "Big Bunny 5K and Kids' Fun Run"],
    ],
    attendanceNote: [
      [
        "Preregistration is required for every attending child and adult. Register adults and children separately.",
        "Every attending child and adult must register in advance. Register adults and children separately.",
      ],
      ...appendedNoteEdits(
        "Registration starts February 9. Register each attendee ages 2 and up. Ages 2–12 cost $20 and ages 13+ cost $10. " +
          "Register children under 2 if they join the activities or need their own plate of food.",
        "Registration starts February 9. Register everyone age 2 or older. Admission for ages 2–12 is $20. For ages 13 and up, it's $10. " +
          "Register children under 2 if they join the activities or need their own plate of food.",
      ),
    ],
    description: [
      [
        /Lace up and join the fun at the Big Bunny 5K! Run, walk, or hop your way through a (\d+(?:\.\d+)?)-mile course winding through the streets of Cupertino, starting and finishing at the Cupertino Civic Center\./g,
        "The Big Bunny 5K starts and ends at the Cupertino Civic Center. Run, walk, or hop along the $1-mile route through Cupertino.",
      ],
      [
        /Whether you're racing for a personal best or enjoying a morning out with friends and family, this community fun run is the perfect way to kick off the day\. For our youngest participants \(ages (\d+) and under\), we offer a special kid-friendly course on Library Field—short, sweet, and designed for maximum fun\. Everyone who participates is a winner!/g,
        "Children ages $1 and under can take a short course on Library Field.",
      ],
      [
        /Join the Cupertino Senior Center for the Live Well Age Well Health Expo designed for individuals ages (\d+) and better\./g,
        "The Cupertino Senior Center invites people ages $1 and up to the Live Well Age Well Health Expo.",
      ],
      [
        /The Cupertino (Cherry Blossom|Holi) Festival is a City-sponsored event managed by an external organization\. For (?:festival )?details, visit the event organizer's webpage\./g,
        "The city sponsors the Cupertino $1 Festival, and an outside organization runs it. Visit the organizer's website for details.",
      ],
      [
        /The Cupertino Spelling Bee is an annual contest for Cupertino students in grades 2-5, and is organized by the Cupertino Parks and Recreation Department and the Cupertino Youth Activity Board\. Please note: The Cupertino Spelling Bee is not affiliated with the (National Scripps|Scripps National) Spelling Bee and we cannot sponsor or send winners to the National Spelling Bee\./g,
        "The Cupertino Parks and Recreation Department and the Cupertino Youth Activity Board organize this annual contest for Cupertino students in grades 2-5. The Cupertino Spelling Bee is not affiliated with the $1 Spelling Bee. Organizers cannot sponsor or send winners to the National Spelling Bee.",
      ],
      [
        /All attendees must register and children must be accompanied by an adult\. (\$\d+) Resident \| (\$\d+) Non-resident\.?$/g,
        "Everyone must register. Children must be accompanied by an adult. Admission is $1 for residents and $2 for nonresidents.",
      ],
      [/\. The Classroom$/g, "."],
      ["make the Valentines Day feel", "make Valentine's Day feel"],
      ["games and activities, sweet treat, and a keepsake photo", "games and activities, a sweet treat, and a keepsake photo"],
      ["Create sweet lasting memories", "Create sweet, lasting memories"],
      ["Explore booths, hands-on activities, live entertainment, food trucks, and connect with", "Explore booths, hands-on activities, live entertainment, and food trucks. Connect with"],
      // Use the city's plain-text event heading in the description.
      [/^<hack> Cupertino\b/g, "Hack Cupertino"],
      [
        /^An overnight Cupertino hackathon for ages (\d+[-–]\d+)\./g,
        "Cupertino's overnight hackathon is for ages $1.",
      ],
      [
        /During our opening ceremony, we will present a problem (?:in|on) which teams or individuals will work together to create an app, software, or website which will address the topic\./g,
        "At the opening ceremony, organizers will present a challenge. Participants can work alone or in teams to build an app, other software, or a website that addresses it.",
      ],
      ["Event Details Date:", "Event details: Date:"],
      [/(\bDate: [^.!?;]+) Time:/g, "$1; Time:"],
      [/(\bLocation: [^.!?;]+) Address:/g, "$1; Address:"],
      [/(\bCA \d{5}(?:-\d{4})?) Event Registration Visit /g, "$1. Event registration: Visit "],
      ["Special Guests & Raffle Prizes The event", "Special guests & raffle prizes: The event"],
      ["Ctsc-sponsored", "CTSC-sponsored"],
      ["Raffle winner must", "The raffle winner must"],
      ["Register Registration will open", "Registration will open"],
      [
        "join the excitement of an egg hunt. Registration will open with spring activity registration.",
        "join the excitement of an egg hunt. Sign up when spring activity registration opens.",
      ],
      [
        "Enjoy a family-friendly evening of 9-hole Foot Golf, a fun twist on traditional golf where you kick a soccer ball toward the hole.",
        "Play a 9-hole round of FootGolf, a version of golf in which you kick a soccer ball toward the hole.",
      ],
      [
        "Your registration includes soccer ball rental, green fees, snacks, and prizes for top overall scores.",
        "Registration includes a soccer ball rental, green fees, and snacks. Prizes are awarded for the top overall scores.",
      ],
      [
        "Prizes are awarded for the top overall scores. Perfect for all ages and skill levels.",
        "Prizes are awarded for the top overall scores. Players of all ages and skill levels are welcome.",
      ],
      ["Deaf and hard of hearing children, along with", "Deaf and hard-of-hearing children, along with"],
      ["Santa only communicates using sign language but an interpreter will be on-site to help translate for friends and family.", "Santa communicates only in sign language, but an interpreter will be on-site to help translate for friends and family."],
      ["about early Cupertino history, the craft of blacksmithing, and learn from our experienced", "about early Cupertino history and the craft of blacksmithing. Learn from our experienced"],
      ["Learn from our experienced blacksmith, who will be firing the forge to give demonstrations.", "An experienced blacksmith will fire up the forge for demonstrations."],
      ["bring a flashlight or head-lamp", "bring a flashlight or headlamp"],
      [
        "Enjoy the moment the tree is illuminated with hundreds of twinkling lights, live music from a local choir, and festive holiday cheer.",
        "Watch the tree light up with hundreds of twinkling lights and hear live music from a local choir.",
      ],
      ["Registration will open with winter activity registration.", "Sign up when winter activity registration opens."],
      [
        "Celebrate Valentine's Day with a memorable family night out at our Sweetheart Social! This event is the perfect way to " +
          "make Valentine's Day feel extra special for you and your loved ones. Enjoy an evening filled with hands-on Valentine " +
          "crafts, fun games and activities, a sweet treat, and a keepsake photo! Create sweet, lasting memories, and treat your " +
          "family to a night of love and laughter.",
        "Celebrate Valentine's Day with your family at the Sweetheart Social. The evening includes Valentine crafts, games and " +
          "other activities, a sweet treat, and a keepsake photo.",
      ],
      [
        /grades (\d+)[-–](\d+)\. The Cupertino Spelling Bee is not affiliated with the Scripps National Spelling Bee\. Organizers cannot sponsor or send winners to the National Spelling Bee\./g,
        "grades $1–$2. The local contest is not affiliated with the Scripps National Spelling Bee. Organizers cannot sponsor " +
          "winners or send them to the national competition.",
      ],
      [
        "Deaf and hard-of-hearing children, along with their families, are invited to spend time with a Santa who understands " +
          "sign language! Santa communicates only in sign language, but an interpreter will be on-site to help translate for " +
          "friends and family.",
        "Deaf and hard-of-hearing children and their families can meet Santa, who communicates only in sign language. An " +
          "interpreter will be on site to help friends and family.",
      ],
      [
        "Enjoy a fun-filled Night Hike and Flashlight Tour of McClellan Ranch Preserve and Blackberry Farm! We will explore the woods " +
          "and nature at night, learn about nocturnal animals' special adaptations, and test our heightened senses in the dark with " +
          "games and activities.",
        "Take a flashlight hike through the woods at McClellan Ranch Preserve and Blackberry Farm. Learn how nocturnal animals adapt " +
          "to the dark and test your senses with games and activities along the way.",
      ],
      [
        "Please wear appropriate walking shoes and a warm jacket and bring a flashlight or headlamp.",
        "Wear walking shoes and a warm jacket. Bring a flashlight or headlamp.",
      ],
      [
        "Teens, need a productive place to study? The Youth Activity Board is opening the Quinlan Community Center's banquet hall " +
          "for a special teen study space.",
        "The Youth Activity Board is opening the Quinlan Community Center's banquet hall so teens can study for exams.",
      ],
      [
        "Enjoy free Panda Express, snacks, and coffee while you settle in and prepare for exams. When you're ready for a break, " +
          "unwind with recreational games and calming activities. Cupertino Café is free, but please RSVP so we know how much food to " +
          "order.",
        "Enjoy free Panda Express, snacks, and coffee. Take a study break with games and relaxing activities. Cupertino Café is " +
          "free. Please RSVP so organizers know how much food to order.",
      ],
      [
        "Cupertino's annual Earth and Arbor Day Festival is an interactive event that invites community members of all ages to " +
          "learn about environmental issues and solutions in a family-friendly atmosphere. Explore booths, hands-on activities, live " +
          "entertainment, and food trucks. Connect with local organizations working to protect our environment at this free community " +
          "event.",
        "People of all ages can explore environmental issues and solutions at Cupertino's free annual Earth and Arbor Day Festival. " +
          "Visit booths, try hands-on activities, and meet local organizations working to protect the environment. The festival also " +
          "features live entertainment and food trucks.",
      ],
      [
        "For additional information on the City's Earth and Arbor Day festival, see the Earth and Arbor Day Festival webpage.",
        "See the festival website for details.",
      ],
      [
        "This event is focused on helping teens explore City of Cupertino summer job opportunities and volunteer programs that " +
          "build real-world skills and look great on college and job applications. Learn about opportunities like REV, YAB, LIT, and " +
          "Techie Teens, and meet the staff who coordinate and recruit for these programs.",
        "Teens can explore summer jobs and volunteer programs with the City of Cupertino. Meet the staff who coordinate and recruit " +
          "for programs such as REV, YAB, LIT, and Techie Teens. These programs help teens build skills they can highlight on college " +
          "and job applications.",
      ],
      [
        "In addition, the fair will include mental health and wellness resources through IDC Wellness, so teens can also learn what " +
          "support is available to them.",
        "Teens can also find mental health and wellness resources from IDC Wellness.",
      ],
      [
        "Discover what makes Cupertino Preschool a welcoming, nurturing place for your child to learn and grow! Bring your little " +
          "ones and explore our classrooms and outdoor play areas, meet our caring teachers and administrators, and get all your " +
          "questions answered about our program, curriculum, and enrollment process. Kids can experience our play-based environment " +
          "while parents learn how we support early learning, social development, and a smooth transition into kindergarten. Can't " +
          "make the Open House?",
        "Bring your children to explore Cupertino Preschool's classrooms and outdoor play areas. Meet teachers and administrators " +
          "and ask about the program, curriculum, and enrollment. While children try play-based activities, parents can learn how the " +
          "preschool supports early learning, social development, and the transition to kindergarten. Can't make the open house?",
      ],
      [
        // Cupertino lists Dec. 19 and then Jan. 9. Keep the hours on each dated listing.
        // https://www.cupertino.gov/Parks-Recreation/Events/McClellan-Events/Environmental-Education-Center-Open-House
        /(?:Drop by|Visit) the Environmental Education Center \(EEC\) at McClellan Ranch Preserve every Saturday (from \d{1,2}(?::\d{2})? [ap]\.m\. to \d{1,2}(?::\d{2})? [ap]\.m\.)(?: for family fun and discovery\.)?/g,
        "Visit the Environmental Education Center (EEC) at McClellan Ranch Preserve $1",
      ],
      [
        "Meet the City's animal ambassadors, explore local wildlife, engage with preserve staff and park rangers, and enjoy " +
          "hands-on activities that bring nature to life.",
        "Families can meet the city's animal ambassadors, learn about local wildlife, talk with preserve staff and park rangers, " +
          "and try hands-on activities.",
      ],
      [
        /Community members are invited to visit the Baer Blacksmith Shop from ((?:noon|\d{1,2}(?::\d{2})? [ap]\.m\.) to \d{1,2}(?::\d{2})? [ap]\.m\.) and learn about early Cupertino history and the craft of blacksmithing\./g,
        "From $1, visit the Baer Blacksmith Shop to learn about Cupertino's early history and the craft of blacksmithing.",
      ],
      [
        "The AAPI Multicultural Festival is a City-sponsored event organized by the Asian American Parents Association (AAPA) and " +
          "the Cupertino Library Foundation. For details, visit the event organizer's webpage.",
        "The Asian American Parents Association (AAPA) and the Cupertino Library Foundation organize the city-sponsored AAPI " +
          "Multicultural Festival. Visit the organizer's website for details.",
      ],
    ],
    blurb: [
      [
        "Walk through Memorial Park for the City-sponsored Cupertino Cherry Blossom Festival, run by an outside organization; the organizer's webpage lists what's on.",
        "Visit Memorial Park for the city-sponsored Cupertino Cherry Blossom Festival. Check the organizer's website for the program.",
      ],
      [
        "Head to Memorial Park for the City-sponsored Cupertino Holi Festival, managed by an outside organization, and check its webpage for the lineup.",
        "Celebrate Holi at Memorial Park. Check the organizer's website for the lineup at this city-sponsored festival.",
      ],
      [
        /Browse health booths and resources, and sit in on educational sessions at the Cupertino Senior Center's expo for people ages (\d+) and better\./g,
        "Explore health resources and attend educational sessions at the Cupertino Senior Center's expo for people ages $1 and up.",
      ],
      ["for deaf and hard of hearing families.", "for deaf and hard-of-hearing families."],
      ["and join holiday crafts with your family.", "and make holiday crafts with your family."],
      ["Cupertino’s hackathon", "Cupertino's hackathon"],
      ["with a kids fun run too.", "with a kids' fun run too."],
      [
        /Run, walk, or hop a (\d+(?:\.\d+)?)-mile course through Cupertino streets, starting and finishing at the Civic Center, with a kids' fun run too\./g,
        "Run, walk, or hop through Cupertino on a $1-mile course that starts and ends at the Civic Center. Kids can also join a fun run.",
      ],
      [
        "Learn about environmental issues and solutions at Cupertino's annual festival, with interactive activities for all ages.",
        "Explore environmental issues and solutions through hands-on activities for all ages at Cupertino's annual festival.",
      ],
      [
        "Spend a Valentine's Day family night out at the Sweetheart Social at Quinlan Community Center.",
        "Bring the family to Quinlan Community Center for the Sweetheart Social, an evening celebrating Valentine's Day.",
      ],
      [
        "Meet a sign-language-fluent Santa with an on-site interpreter for deaf and hard-of-hearing families.",
        "Meet Santa, who is fluent in sign language. An interpreter will be on site for deaf and hard-of-hearing families.",
      ],
      [
        "Spend a Valentine's Day family night out with your loved ones at a community center social built around the holiday.",
        "Celebrate Valentine's Day with a family night out at the community center.",
      ],
      [
        "Study for exams in the Quinlan Community Center banquet hall, set up as a teen study space with free Panda Express, " +
          "snacks, and coffee.",
        "Teens can study for exams in the Quinlan Community Center's banquet hall. Free Panda Express, snacks, and coffee are " +
          "available.",
      ],
      [
        "Meet animal ambassadors and try nature-focused hands-on activities alongside park rangers.",
        "Meet animal ambassadors and try hands-on nature activities with park rangers.",
      ],
      [
        "See a working forge in action and learn blacksmithing basics from an experienced smith at McClellan Ranch.",
        "At McClellan Ranch, watch an experienced smith work at the forge and learn the basics of blacksmithing.",
      ],
      [
        "Attend the city-sponsored AAPI Multicultural Festival at Community Hall, organized by the Asian American Parents " +
          "Association and the Cupertino Library Foundation.",
        "Join the city-sponsored AAPI Multicultural Festival at Community Hall. The Asian American Parents Association and the " +
          "Cupertino Library Foundation organize the festival.",
      ],
    ],
  },
  "City Newsletter": {
    title: [
      [/^Digital Literacy Course with Tech Exchange \((\d+)-part series\)$/g, "Digital Literacy Course with Tech Exchange ($1-Part Series)"],
      [/^Kid's Career Fair: Academic Pathways Initiative$/g, "Kids' Career Fair: Academic Pathways Initiative"],
      [/^Bookpage Ornament Workshop$/g, "Book Page Ornament Workshop"],
      [/^Ukrainian English Storytime$/g, "Ukrainian and English Storytime"],
      [/^Don Ross & Julie Malía: Same Sky album concert$/g, "Don Ross & Julie Malía: Same Sky Album Concert"],
      [/^Saint Michael Trio: What's The Big Deal About Beethoven\?$/g, "Saint Michael Trio: What's the Big Deal About Beethoven?"],
      [
        /^Lghs Band & Color Guard at Lgs Rec Holiday Parade$/g,
        "LGHS Band & Color Guard at LGS Rec Holiday Parade",
      ],
      ["Pal Speaker Series:", "PAL Speaker Series:"],
      ["(Teens/Adults)", "(Teens / Adults)"],
      ["Landlord/Tenant Counseling", "Landlord / Tenant Counseling"],
      ["Faculty/Staff Appreciation Night:", "Faculty / Staff Appreciation Night:"],
      ["– Acc Men's Soccer Tournament", "– ACC Men's Soccer Tournament"],
      [/^Celebrate Diwali by Painting Diya$/g, "Celebrate Diwali by Painting Diyas"],
      [/^Should I Start a Business\? presented by SCORE Silicon Valley$/g, "Should I Start a Business? Presented by SCORE Silicon Valley"],
      [/^(The Story of Christ's Birth:) [Ss]hort [Ff]ilm by the Chosen$/g, "$1 Short Film by The Chosen"],
      [/^Parents'? Night Out \(Ages (\d+)-(\d+)\)$/g, "Parents' Night Out (Ages $1–$2)"],
      [/^Kids Crafts at Central Park Library$/g, "Kids' Crafts at Central Park Library"],
      [/^Stanford Women's Gymnastics Kids Night Out vs\. Michigan$/g, "Stanford Women's Gymnastics Kids' Night Out vs. Michigan"],
      [/^All Ages Storytime: Baby Beluga$/g, "All-Ages Storytime: Baby Beluga"],
    ],
    attendanceNote: [
      ["The session is full and the city has a waitlist.", "The session is full, and the city has a waitlist."],
      ...appendedNoteEdits(
        "Open to adults 18 and older. Optional signup sends an email reminder.",
        "Open to adults 18 and older. Use the optional signup to receive an email reminder.",
      ),
      [/^Ages (\d+)\+; select the afternoon teen\/adult workshop when registering\.$/g, "Ages $1+. When registering, choose the afternoon workshop for teens and adults."],
    ],
    blurb: [
      [
        /^Ride along with the Senior Center group, ages (\d+) and up, to see San Francisco Ballet perform The Nutcracker; lunch is not included\.$/g,
        "If you're $1 or older, join the Senior Center group to see San Francisco Ballet perform \"The Nutcracker.\" Lunch is not included.",
      ],
      [
        /Help clear invasive, non-native plants from the park on a volunteer workday; teens (\d+) and older can join solo, while ages (\d+) to (\d+) need an adult\./g,
        "Help clear invasive, non-native plants from the park. Volunteers $1 and older can work independently. An adult must accompany volunteers ages $2 to $3.",
      ],
      [
        "Listen to winter storytime with pop-up books, then browse a winter-themed pop-up collection; blankets and stuffies are welcome.",
        "Listen to stories from pop-up books, then browse the winter collection. Blankets and stuffies are welcome.",
      ],
      [
        "Join kids' games and crafts, catch the special entertainment, and cheer the countdown to noon with an eco-friendly confetti cannon blast.",
        "Kids can play games, make crafts, and enjoy special entertainment. Count down to noon with a blast from an eco-friendly confetti cannon.",
      ],
      [
        "Help document plants and animals across Coyote Valley at this community BioBlitz at Laguna Seca Open Space Preserve.",
        "Join the community BioBlitz at Laguna Seca Open Space Preserve to help document Coyote Valley's plants and animals.",
      ],
      [
        "Discuss Stephanie Krzywonos's Antarctica memoir 'The Blue Hours' with the Los Gatos Library Nature Book Club, with library copies available.",
        "The Los Gatos Library Nature Book Club will discuss 'The Blue Hours,' Stephanie Krzywonos's memoir of Antarctica. The library has copies.",
      ],
      [
        /Drop off kids ages (\d+)-(\d+) for themed activities, games, a movie, and pizza dinner while you enjoy a night out\./g,
        "Drop off kids ages $1–$2 for themed activities, games, a movie, and a pizza dinner while you enjoy a night out.",
      ],
      [
        "Watch Stanford host Sacramento State, Washington and Arizona State in a four-team gymnastics meet that honors the seniors, with free t-shirts while supplies last.",
        "Stanford hosts Sacramento State, Washington, and Arizona State in a four-team gymnastics meet honoring the seniors. Free T-shirts are available while supplies last.",
      ],
      [
        "Join an AIA year-end giving event benefiting Loaves and Fishes, with Mayor Matt Mahan as chief guest and an RSVP link provided.",
        "Use the RSVP link to join Mayor Matt Mahan, the guest of honor at AIA's year-end benefit for Loaves and Fishes.",
      ],
      [
        "Watch Stanford women's basketball host Arizona State, with holiday photo ops, in-game contests, and a toy drive at the gates for a new, unwrapped toy.",
        "Stanford hosts Arizona State in women's basketball. Take holiday photos, enter in-game contests, and bring a new, unwrapped toy to the gates for the toy drive.",
      ],
      [
        "Make holiday gift bows from old books, with supplies available first-come, first-served.",
        "Turn old books into holiday gift bows. Participants get supplies in order of arrival.",
      ],
      [/^Walk downtown galleries, shop local retailers for holiday gifts, /g, "Visit downtown galleries, shop for holiday gifts at local retailers, "],
      [
        "Try seven hands-on stations run by Irvington High students, where kids test out jobs like doctor, engineer, coder, and lawyer.",
        "Try out roles like doctor, engineer, coder, or lawyer at seven hands-on stations led by Irvington High students.",
      ],
      [
        "Wear an outrageous holiday sweater to the museum and save $2 on admission while the kids play.",
        "Wear an outrageous, festive, or ugly holiday sweater and save $2 on museum admission.",
      ],
      [
        "Watch a light and sound show with snow flurries every 30 minutes, then pose by the glowing sphere tree with Snowman Hot Chocolate.",
        "Watch a light and sound show with snow flurries every 30 minutes. Take photos by the glowing sphere tree and enjoy Snowman Hot Chocolate.",
      ],
      [
        "Watch the oath of office for the incoming mayor and two councilmembers, and hear recognition of the outgoing elected officials.",
        "See Santa Clara's incoming mayor and two councilmembers take the oath of office. The city will also recognize its outgoing elected officials.",
      ],
      [
        "Read aloud for 10 minutes one-on-one with a Canine Companions therapy dog, open to kids in grades K-8 with registration for one time slot.",
        "Spend 10 minutes reading aloud to a Canine Companions therapy dog. Kids in grades K–8 must register for one slot.",
      ],
      [
        /Meet the TRUST team at (?:their information table and learn about mental health and substance use crisis support that responds without law enforcement|its information table and learn how it responds to mental health and substance use crises without involving law enforcement)\./g,
        "Meet the TRUST team at its information table and learn about mobile support for mental health and substance use crises.",
      ],
      [
        "Use free AI tools to research customers, draft a sales pitch, and build a seven-day demand test; bring a laptop and idea.",
        "Use free AI tools to research customers, draft a sales pitch, and plan a seven-day test of customer demand. Bring a laptop and a business idea.",
      ],
      [
        "Learn to use free AI tools to research customers and competitors, draft a sales pitch, and build a seven-day demand test; bring a laptop and your business idea.",
        "Use free AI tools to research customers and competitors, draft a sales pitch, and plan a seven-day test of customer demand. Bring a laptop and your business idea.",
      ],
      [
        "Hear pianist Hélène Grimaud play Rachmaninoff followed by late sonatas by Beethoven and Schubert.",
        "Hear pianist Hélène Grimaud play pieces by Rachmaninoff, then late sonatas by Beethoven and Schubert.",
      ],
      [
        "Practice everyday English speaking for work and daily life in a beginner-level class for adults 18 and older, with no registration needed.",
        "Practice speaking English for work and daily life in a beginner class for adults 18 and older. No registration is needed.",
      ],
      [
        "See the holiday lights on foot, eat from the food trucks, browse the market, and take photos; every person needs a ticket.",
        "See the holiday lights on foot, get food from the trucks, browse the market, and take photos. Everyone needs a ticket.",
      ],
      [
        "Watch Stanford take on Pacific after a pre-game Kids Zone with pop-a-shot hoops, sign making, face painting, and a photobooth.",
        "Before Stanford plays Pacific, stop by the Cardinal Kids Zone for pop-a-shot hoops, sign making, face painting, and a photo booth.",
      ],
      [
        "Watch Frank Capra's 1946 holiday classic, with an introduction and post-film discussion led by film studies professor Christina Wright.",
        "Watch Frank Capra's 1946 holiday classic. Film studies professor Christina Wright introduces the screening and leads a discussion afterward.",
      ],
      [
        "Watch Stanford women's lacrosse host Stony Brook, with the team coming off its first NCAA Quarterfinals trip.",
        "Watch Stanford women's lacrosse host Stony Brook. The team is coming off its first appearance in the NCAA quarterfinals.",
      ],
      [
        /^Learn beginner car basics, including (?:handling|how to handle) a flat tire, an overheating engine, a flashing check engine light,? and a dead key fob\.$/g,
        "In this workshop for beginners, learn how to handle a flat tire, an overheating engine, a flashing check engine light, or a dead key fob.",
      ],
      [
        "Watch Frank Capra's 1946 film \"It's a Wonderful Life\" with an introduction and post-film discussion led by film professor Christina Wright.",
        "Watch Frank Capra's 1946 film \"It's a Wonderful Life.\" Film professor Christina Wright introduces the screening and leads a discussion afterward.",
      ],
      [
        "Try pop-a-shot hoops, sign making, face painting, and a photobooth in the kids zone, then watch Stanford take on Pacific at 1 PM.",
        "Try pop-a-shot hoops, sign making, face painting, and a photo booth in the Cardinal Kids Zone. Stanford takes on Pacific at 1 PM.",
      ],
      [
        "Stroll the lit-up park paths, try the family activity zones, and catch live entertainment and a weather-permitting drone light show.",
        "Stroll the lit-up park paths, visit the family activity zones, and catch live entertainment. There's also a drone light show if weather allows.",
      ],
      [
        "Walk the holiday lights, take photos at the display spots, and shop the holiday market, with every person needing a ticket.",
        "Walk through the holiday lights, take photos at the display spots, and shop the holiday market. Every guest needs a ticket.",
      ],
      [
        "Get free one-on-one help with landlord and tenant questions from Project Sentinel staff, first-come, first-served for Santa Clara County residents.",
        "Project Sentinel staff offer Santa Clara County residents free one-on-one help with landlord-tenant questions. Help is first come, first served.",
      ],
      [
        "and catch Stoney Mountain Ramblers play live at 9:30.",
        "and hear live music from Stoney Mountain Ramblers at 9:30.",
      ],
      [
        "Watch Xina Xurner and Tzotzona perform loud electronic music with physical performance, set against visuals by Christopher Richmond.",
        "See Xina Xurner combine loud electronic music with physical performance. Tzotzona also performs, and Christopher Richmond provides visuals.",
      ],
      [
        "Tour Patty Chang: surfacing with co-curator Marci Kwon, who leads a special walkthrough of this exhibition about the ocean.",
        "Tour Patty Chang: surfacing, an exhibition about the ocean, with co-curator Marci Kwon.",
      ],
      [
        "Tour the photosculpture exhibition Solid Pictures with Associate Curator of European Art Patrick R. Crowley, who leads this highlights walkthrough.",
        "Tour the photosculpture exhibition Solid Pictures with Patrick R. Crowley, associate curator of European art.",
      ],
      [
        "Run or walk the 5K at Homestead High, or bring kids 5 and younger for the Kids Dash, with sponsor booths and awards.",
        "Run or walk the 5K at Homestead High, or bring children ages 5 and younger for the Kids Dash. The event includes sponsor booths and awards.",
      ],
      [
        "Run or walk the 5K at Homestead High School, with a Kids Dash for ages 5 and younger, sponsor booths and awards.",
        "Run or walk the 5K at Homestead High School. There's also a Kids Dash for ages 5 and younger, plus sponsor booths and awards.",
      ],
      [
        "Hear Peter Asher play songs from Peter & Gordon and tell stories from his six-decade music career, joined by Robert Berry and Aubrey Richmond.",
        "Hear Peter Asher play songs from Peter & Gordon and tell stories from his six-decade music career. Robert Berry and Aubrey Richmond join him.",
      ],
      [
        "Watch Irish-born comedian David Nihill trade observational storytelling and riffs on books he's read in a Thursday evening show at the Carriage House.",
        "At the Carriage House on Thursday evening, watch Irish-born comedian David Nihill mix observational storytelling with riffs on books he's read.",
      ],
      [
        "Watch Irish-born comedian David Nihill mix observational storytelling with books he's read in his Taking Tangents Tour show.",
        "On his Taking Tangents Tour, Irish-born comedian David Nihill mixes observational storytelling with riffs on books he's read.",
      ],
      [
        "Hear the Silicon Valley Youth Harp Ensemble play seasonal songs at the museum, included with Museum admission.",
        "Hear the Silicon Valley Youth Harp Ensemble play seasonal songs at the museum. The concert is included with admission.",
      ],
      [
        "Hear the Saint Michael Trio talk through and perform Beethoven's Archduke Trio in an informance that explains why his music matters.",
        "Hear the Saint Michael Trio perform Beethoven's Archduke Trio and explain why his music matters.",
      ],
      [
        /Shop holiday gifts from more than (\d+) South Bay artisans and watch live creative process demos along Castro Street\./g,
        "Shop for holiday gifts from more than $1 South Bay artisans and watch live craft demonstrations along Castro Street.",
      ],
      [
        "Dance to a DJ, nibble light refreshments, and dress in festive attire at this holiday gala for ages 55 and up.",
        "Dance to music from a DJ and enjoy light refreshments at this holiday gala for ages 55 and up. Festive attire is encouraged.",
      ],
      [
        "Spin dreidels, make holiday crafts, sing songs, and watch a menorah lighting demonstration led by the Chabad Jewish Center of Mountain View.",
        "Spin dreidels, make holiday crafts, sing songs, and watch a menorah-lighting demonstration led by the Chabad Jewish Center of Mountain View.",
      ],
      [
        "Drop off your 3-to-5-year-old for themed activities, games, a movie, and pizza dinner while you get a night to yourself.",
        "Drop off your child, age 3 to 5, for themed activities, games, a movie, and a pizza dinner while you get a night out.",
      ],
      [
        "Learn what hardware and software do, then practice navigating the desktop, opening programs and managing files in a " +
        "hands-on beginner workshop with a Q&A.",
        "Learn what hardware and software do, then practice navigating the desktop, opening programs, and managing files. This " +
        "hands-on workshop for beginners includes a Q&A.",
      ],
      [
        "Make a bookpage ornament in a free community workshop",
        "Make an ornament from book pages at a free community workshop",
      ],
      [
        "Watch Stanford take on San Jose State in men's basketball and drop an unwrapped toy for ages newborn to 12 at the doors.",
        "Watch Stanford take on San Jose State in men's basketball. You can drop off an unwrapped toy for a child age 12 or younger at the doors.",
      ],
      [
        "Learn computer hardware, software, desktop navigation, opening programs and managing files in a hands-on beginner workshop with a Q&A session.",
        "Learn about computer hardware and software and practice using the desktop, opening programs, and managing files. The beginner workshop includes a Q&A.",
      ],
      [
        "Learn email, safe internet searching, Google tools and low-cost internet plans in a four-session Tech Exchange course, with a laptop and certificate for finishers.",
        "Learn about email, safe internet searching, Google tools, and low-cost internet plans in four sessions with Tech Exchange. Complete the course to receive a laptop and a certificate.",
      ],
      [
        "read spoken word poetry alongside Stanford's Spoken Word Collective.",
        "read spoken-word poetry alongside Stanford's Spoken Word Collective.",
      ],
      [
        /Eat a holiday breakfast at the Sunnyvale Senior Center and get a photo with Santa; tickets are (\$\d+(?:\.\d{2})?), free for children (\d+) and under\./g,
        "Have a holiday breakfast at the Sunnyvale Senior Center and get a photo with Santa. Tickets are $1. Children $2 and under get in free.",
      ],
      [
        /Tour one public and four historic Santa Clara homes (?:decorated for the holidays, guided by volunteers from the Historic Preservation Society|decked out for the holidays, led by Historic Preservation Society volunteers)\./g,
        "See four historic private homes and one public site on a holiday tour staffed by Historic Preservation Society volunteers.",
      ],
      [
        /^Watch (Home Alone|The Grinch) on a holiday movie afternoon at The View Teen Center, with popcorn\./g,
        'Watch "$1" and have popcorn during The View Teen Center\'s holiday movie afternoon.',
      ],
      [
        "Join teen team challenges with music, creative tasks, friendly competition, prizes, and snacks at the View Teen Center.",
        "Team up with other teens for creative challenges and friendly competition at The View Teen Center. The evening includes music, prizes, and snacks.",
      ],
      [
        "compete for bragging rights against other teens at The View Teen Center.",
        "compete against other teens for bragging rights at The View Teen Center.",
      ],
      [
        "Knit or crochet your own project alongside other adults at Friday morning Yarn Lab, with first-come tables and no instruction.",
        "Adults can bring a knitting or crochet project to Yarn Lab on Friday morning. Tables are first come, first served. There's no formal instruction.",
      ],
      [
        "Bring your own knitting or crochet project to this adults-only social session on Friday morning, with no formal instruction and first-come tables.",
        "Adults can bring a knitting or crochet project to Yarn Lab on Friday morning. Tables are first come, first served. There's no formal instruction.",
      ],
      [
        "Hear the YEGE Guzheng Ensemble, a local Bay Area group, play the guzheng, a traditional Chinese plucked zither, in a short concert.",
        "Hear the Bay Area's YEGE Guzheng Ensemble play the guzheng, a traditional Chinese plucked zither, in a short concert.",
      ],
      [
        "Get one-on-one help from the city's Rent Stabilization Division, with housing resources and referrals for Mountain View tenants, in person or online.",
        "Mountain View tenants can get one-on-one help, housing resources, and referrals from the city's Rent Stabilization Division. Join in person or online.",
      ],
      [
        "Tour the museum's galleries with your family on a walk led from a naturalist's perspective, included with museum admission.",
        "Explore the museum's galleries from a naturalist's perspective on a family tour included with museum admission.",
      ],
      [
        "Spend a Friday evening at SJMA's After Hours program, Maximalist, which is free to attend.",
        "Spend a Friday evening at Maximalist, a free After Hours program at the San José Museum of Art.",
      ],
      [
        "Tour the museum's galleries with your family on a walk led from a naturalist's perspective, free with museum admission.",
        "Explore the museum's galleries from a naturalist's perspective on a family tour, free with museum admission.",
      ],
      [
        "Browse Saturday-morning stalls of produce, bread, prepared foods and coffee, and catch live music from Tallulah starting at 9:30.",
        "Shop for produce, bread, prepared foods, and coffee on Saturday morning. Live music from Tallulah starts at 9:30 that morning.",
      ],
      [
        "Chant the rhythmic words of Bill Martin Jr.'s book, make animal sounds, and act out the zoo animals at this weekly all-ages storytime.",
        "At this all-ages storytime, chant the rhythmic words of Bill Martin Jr.'s book, make animal sounds, and pretend to be the zoo animals.",
      ],
      [
        "Chant the rhythmic words of Bill Martin Jr.'s storytime book with your kids, make animal sounds, and act out the zoo animals together.",
        "At this all-ages storytime, chant the rhythmic words of Bill Martin Jr.'s book, make animal sounds, and pretend to be the zoo animals.",
      ],
      [
        "Visit the Children's Discovery Museum for holiday-themed programming, with the museum's seasonal activities running through the holiday stretch.",
        "Explore holiday-themed activities at the Children's Discovery Museum.",
      ],
      [
        "Watch Stanford host Virginia at Maples Pavilion for the ACC home opener, with faculty and staff recognized and ACC cups while supplies last.",
        "Watch Stanford host Virginia at Maples Pavilion for the ACC home opener. Faculty and staff will be recognized, and ACC cups will be available while supplies last.",
      ],
      [
        "Stroll through the shops and restaurants of Historic Saratoga Village on a Friday evening wine walk, with tickets sold through Eventbrite.",
        "Take a Friday evening wine stroll through the shops and restaurants of Historic Saratoga Village. Tickets are sold through Eventbrite.",
      ],
      [
        /^(Take a Friday evening wine stroll through the shops and restaurants of Historic Saratoga Village\.) Tickets are sold through Eventbrite\./g,
        "$1 Advance tickets are sold through Eventbrite.",
      ],
      [
        "Play free drop-in board games, from strategy to card and family games, on a first-come, first-served basis at any age.",
        "Drop in for free board and card games, including strategy and family-friendly games. All ages are welcome. Space is available on a first-come, first-served basis.",
      ],
      [
        "Make your own lip balm from all-natural ingredients and learn about beeswax, in a workshop for teens in grades 6-12.",
        "Teens in grades 6-12 can make their own lip balm from all-natural ingredients and learn about beeswax.",
      ],
      [
        "Browse a one-day sale of books for kids and adults, plus DVDs, Blu-rays and music CDs, supporting library programs and literacy.",
        "Shop for books for children and adults, DVDs, Blu-rays, and music CDs at this one-day sale. Proceeds support library programs and literacy.",
      ],
      [
        "Shop fresh produce, baked goods, local artisan goods and prepared foods at the Hammer Theatre Plaza market's final stand of the season.",
        "Visit Hammer Theatre Plaza for the season's last farmers' market, with fresh produce, baked goods, local artisan goods, and prepared foods.",
      ],
      [
        "Volunteer at the NUMU community craft table in Old Town Los Gatos, helping with set-up, breakdown and craft management during three shift options.",
        "Take one of three volunteer shifts at the Magical Memories craft table in Old Town Los Gatos.",
      ],
      ["teaching classrooms through Let's Look at Art.", "teaching in classrooms through Let's Look at Art."],
      [
        "Watch No. 24 Stanford women's volleyball host Syracuse at Maples Pavilion, the second match of a five-match homestand.",
        "Watch No. 24 Stanford women's volleyball host Syracuse at Maples Pavilion in the second match of a five-match homestand.",
      ],
      ["Make Advent crafts in the children's wings with all ages,", "Make Advent crafts with people of all ages in the children's wings,"],
      ["visit Santa, Sparky, and the cookie decorating table.", "visit Santa, Sparky, and the cookie-decorating table."],
      [/\bCvmf\b/g, "CVMF"],
      [/\bImax\b/g, "IMAX"],
      ["with proof of Mountain View or Sunnyvale address", "with proof of a Mountain View or Sunnyvale address"],
      ["Paint clay diya, the small oil lamps", "Paint clay diyas, the small oil lamps"],
      ["join storytime and crafts,", "take part in storytime and crafts,"],
      ["join hands-on activities,", "join in hands-on activities,"],
      ["Join the costume parade, critter shows, crafts, and animal enrichment at", "Enjoy the costume parade, critter shows, crafts, and animal enrichment at"],
      ["similar to Bingo,", "similar to bingo,"],
      ["this drop-in social group, no registration required.", "this drop-in social group. No registration required."],
      ["Dance to line dancing and", "Enjoy line dancing and"],
      ["Senior Center lobby, no registration needed.", "Senior Center lobby. No registration needed."],
      ["Columbia Neighborhood Center Gym, no registration needed.", "Columbia Neighborhood Center Gym. No registration needed."],
      ["give a city update while you eat lunch by Table & Terrace at the Chamber luncheon.", "give a city update over lunch from Table & Terrace at the Chamber luncheon."],
      ["Hear violinist Rolando Morejón Reyes lead an ensemble tied to Buena Vista Social Club through Cuban rhythms.", "Hear Cuban rhythms as violinist Rolando Morejón Reyes leads an ensemble with ties to the Buena Vista Social Club."],
      [
        "Paint a winter-themed piece in a guided workshop at the Triton, with materials and up to two glasses of wine included for ages 21+.",
        "This guided winter-themed painting workshop at the Triton is for adults ages 21 and up. Materials and up to two glasses of wine are included.",
      ],
      [
        "Make your own lip balm from simple tools and all-natural ingredients while learning about beeswax, in a workshop for grades 6-12.",
        "In this workshop for grades 6–12, learn about beeswax and make your own lip balm using simple tools and all-natural ingredients.",
      ],
      [
        "Play drop-in board games, from strategy to card games and family favorites, on a first-come, first-served basis at Lakewood Branch Library.",
        "Drop in at Lakewood Branch Library for strategy games, card games, and family favorites. Space is first come, first served.",
      ],
      [
        "Hang Christmas lights and decorations around the Presbyterian Church of Los Gatos campus with other volunteers, with warm drinks and treats provided.",
        "Join other volunteers to hang Christmas lights and decorations around the Presbyterian Church of Los Gatos campus. Warm drinks and treats are provided.",
      ],
      [
        "Attend a Blue Christmas service of Scripture, music, prayers, and remembrance candles, with the names of loved ones who have died read aloud.",
        "Gather for Scripture, music, prayers, and candles of remembrance at the Blue Christmas service. The names of loved ones who have died are read aloud.",
      ],
      [
        "Browse the book sale on the patio run by the Santa Clara City Library Foundation and Friends, which supports library programs.",
        "Browse the Santa Clara City Library Foundation and Friends book sale on the patio. The sale supports library programs.",
      ],
      [
        "Watch Stanford women's lacrosse begin its home schedule against Stony Brook, a team fresh off its first NCAA " +
          "Quarterfinals trip.",
        "Stanford women's lacrosse opens its home schedule against Stony Brook after reaching the NCAA quarterfinals " +
          "for the first time.",
      ],
      [
        "Hear Chris Davis's Mannheim Steamroller perform its Christmas classics live in the group's distinctive sound.",
        "Hear Mannheim Steamroller perform its Christmas classics at San Jose Civic.",
      ],
      [
        "Drop in to make a free craft to take home, led with the Santa Clara County Homesteaders 4-H program while supplies last.",
        "Make a free take-home craft with the Santa Clara County Homesteaders 4-H program. Drop in while supplies last.",
      ],
      [
        "Watch Stanford women's basketball host Arizona State, with holiday photo ops, in-game contests, a toy drive and free " +
          "sweaters for the first fans in.",
        "Stanford hosts Arizona State in women's basketball. Enjoy holiday photos, contests, and a toy drive. Early arrivals get " +
          "free sweaters while supplies last.",
      ],
      [
        "Make ornaments from book pages in a free Pacific Art League workshop at the Huddle at Google Visitor Experience.",
        "Turn book pages into ornaments at Pacific Art League's free workshop in The Huddle at Google Visitor Experience.",
      ],
      [
        "Learn how bones, joints, the brain, spinal cord and nerves work together from teen presenters, with a short lecture and hands-on activities.",
        "In a short talk, teens explain how bones, joints, the brain, the spinal cord, and nerves work together. Hands-on activities follow.",
      ],
      [
        /See (\d+ to \d+) projection-based interactive artworks on neurons and networks by SJSU ART (\d+) students, with music by Column, at no cost\./g,
        "See $1 interactive works of projection art by SJSU ART $2 students. The free show explores neurons and networks with music by Column.",
      ],
      [
        "Learn iPhone and Android emergency features like SOS calls, emergency contacts and Medical ID from a high school volunteer, with your own device for practice.",
        "A high school volunteer explains SOS calls, emergency contacts, and Medical ID on iPhone and Android phones. Bring your phone if you'd like to practice.",
      ],
      [
        /Sit down to a crab and pasta dinner hosted by the Country Woman's Club of Campbell, a fundraiser with (\$[\d,.]+) tickets\./g,
        "Join the Country Woman's Club of Campbell for a fundraising dinner of crab and pasta. Tickets cost $1.",
      ],
      [
        /Parks, Recreation, and Neighborhood Services Director, with (Spanish(?:, Mandarin, and Vietnamese| and Vietnamese)? interpretation)(?: provided)?\./g,
        "Parks, Recreation, and Neighborhood Services Director. $1 will be provided.",
      ],
      [
        "Parks, Recreation, and Neighborhood Services Director, with Spanish interpretation available Wednesday evening.",
        "Parks, Recreation, and Neighborhood Services Director. Spanish interpretation will be available Wednesday evening.",
      ],
      [
        "Practice English reading, speaking, and listening in a group discussion of One for the Murphys by Lynda Mullaly Hunt, with no registration required.",
        "Practice reading, speaking, and listening in English as you discuss 'One for the Murphys' by Lynda Mullaly Hunt. No registration is required.",
      ],
      [
        "Paint with ink on canvas in a Year of the Ram workshop led by Mei-Ying Dell'Aquila, with materials provided.",
        "Paint with ink on canvas in Mei-Ying Dell'Aquila's Year of the Ram workshop. Materials are provided.",
      ],
      [
        "Join this online talk where Stephanie Krzywonos discusses her Antarctica memoir The Blue Hours, with a recording available afterward.",
        "Join Stephanie Krzywonos online as she discusses her memoir of Antarctica, 'The Blue Hours.' A recording will be available afterward.",
      ],
      [
        "Discuss Hans Rosling's Factfulness with fellow readers in person, picking up a copy beforehand at the Senior Center front desk.",
        "Discuss Hans Rosling's 'Factfulness' in person with fellow readers. You can pick up a copy in advance at the Senior Center front desk.",
      ],
      [
        /Design ornaments, customize a stocking, and make a snow globe at a Saturday morning holiday craft session for kids ages (\d+)-(\d+), with registration required\./g,
        "Kids ages $1–$2 can design ornaments, customize a stocking, and make a snow globe on Saturday morning. Registration is required.",
      ],
      [
        /Watch Chef Michele demonstrate how to bake classic brown butter chocolate chip cookies, in a session for ages (\d+) and up\./g,
        "Watch Chef Michele demonstrate how to bake classic brown butter chocolate chip cookies. This session is for people ages $1 and up.",
      ],
      [
        /Make kawaii-style winter artwork with instructor Ava Xiaosy Chen in a workshop for ages (\d+)-(\d+), with all materials included\./g,
        "Make kawaii-style winter art with instructor Ava Xiaosy Chen in this workshop for ages $1–$2. All materials are included.",
      ],
      [
        /Make your own charm bracelet with Em Sweet in a workshop for ages (\d+) and up, with materials included\./g,
        "Make your own charm bracelet with Em Sweet in this workshop for ages $1 and up. Materials are included.",
      ],
      [
        "Bring clothing in good condition you no longer wear and browse the racks to take home new-to-you pieces.",
        "Bring clothes you no longer wear, as long as they're in good condition. Browse the racks for pieces to take home.",
      ],
      [
        "Join the discussion of William Trevor's Felicia's Journey, presented by Linda, with newcomers welcome in person or by Zoom.",
        "Linda presents William Trevor's \"Felicia's Journey\" for discussion. Newcomers are welcome in person or by Zoom.",
      ],
      [
        "Run through downtown streets dressed as Santa Claus, with street closures in effect along the course.",
        "Dress as Santa Claus and run through downtown. Streets along the course will be closed.",
      ],
      [
        "Join a community gathering on civil liberties and the Constitution built around the theme \"The Time to Speak Up is Now,\" held Saturday afternoon in the church fellowship hall.",
        "Join a gathering on civil liberties and the Constitution in the church fellowship hall Saturday afternoon. The theme is \"The Time to Speak Up is Now.\"",
      ],
      [
        "Watch Stanford host North Carolina in a gymnastics meet themed \"Stanford Sticks Together,\" with faculty and staff appreciation.",
        "Watch Stanford host North Carolina in gymnastics. The \"Stanford Sticks Together\" meet honors faculty and staff.",
      ],
      [
        /Watch Chef Michele make classic brown butter chocolate chip cookies step by step, in a demonstration for ages (\d+) and up\./g,
        "Watch Chef Michele make classic brown butter chocolate chip cookies step by step. The demonstration is for people ages $1 and up.",
      ],
      [
        "Talk about death and dying in a lightly moderated adults-only discussion over tea and snacks, with no registration needed.",
        "Join a lightly moderated discussion about death and dying over tea and snacks. The group is for adults only. No registration is required.",
      ],
      [
        "Meet San Jose professionals and special guests at a holiday happy hour hosted by downtown business groups, free with an Eventbrite RSVP.",
        "Meet San Jose professionals and special guests at a free holiday happy hour hosted by downtown business groups. RSVP via Eventbrite.",
      ],
      [
        "Learn how AI is changing college admissions, from evolving policies to ethical use in applications, in a workshop open to teens and parents.",
        "Teens and parents can learn how AI is changing college admissions. The workshop covers evolving policies and ethical use of AI in applications.",
      ],
      [
        "Bring an unfinished craft project to work on alongside other crafters while library staff work on their own projects too.",
        "Bring an unfinished craft project and work alongside other crafters. Library staff will bring their own projects, too.",
      ],
      [
        "View Belle Yang's ink and color works weaving personal history and cultural inheritance into narrative art.",
        "See how Belle Yang uses ink and color to tell stories about her life and cultural heritage.",
      ],
      [
        "Meet San Jose professionals and special guests at a holiday happy hour hosted by four local business and civic groups; " +
          "free with an Eventbrite RSVP.",
        "Meet San Jose professionals and special guests at a holiday happy hour hosted by four local business and civic groups. " +
          "Admission is free with an Eventbrite RSVP.",
      ],
      [
        "Watch four acoustic guitarists, Roxane Elfasci, Minnie Marks, Luca Stricagnoli, and Jim Kimo West, share the stage at " +
          "International Guitar Night.",
        "Hear acoustic guitarists Roxane Elfasci, Minnie Marks, Luca Stricagnoli, and Jim Kimo West perform at International " +
          "Guitar Night.",
      ],
      [
        "Watch Stanford women's basketball take on Miami in a Thursday evening home game on the Maples Pavilion court.",
        "Watch Stanford host Miami in women's basketball on Thursday evening at Maples Pavilion.",
      ],
      [
        /Watch San Francisco Ballet perform The Nutcracker at the Opera House on a Senior Center day trip for ages (\d+) and up\./g,
        "On this Senior Center day trip for ages $1 and up, watch San Francisco Ballet perform \"The Nutcracker\" at the Opera House.",
      ],
      [
        "Watch Stanford host Cal in men's basketball for the first Montgomery Cup, honoring longtime coach Mike Montgomery, at Maples Pavilion.",
        "Watch Stanford host Cal in men's basketball at Maples Pavilion. The teams play for the inaugural Montgomery Cup, which honors longtime coach Mike Montgomery.",
      ],
      [
        "Watch Stanford men's basketball take on Virginia Tech at a football-themed game, with a football jersey giveaway.",
        "Watch Stanford take on Virginia Tech in men's basketball. The football-themed game includes a football jersey giveaway.",
      ],
      [
        "Watch Stanford Women's Basketball face North Carolina at Maples Pavilion.",
        "Watch Stanford's women's basketball team face North Carolina at Maples Pavilion.",
      ],
    ],
    description: [
      [
        /^A community event to document plants and animals in Coyote Valley\./g,
        "Help document Coyote Valley's plants and animals at this community event.",
      ],
      [
        /^Late Christmas Eve worship service at the Presbyterian Church of Los Gatos\. An earlier service is held at /g,
        "This is the later Christmas Eve worship service at the Presbyterian Church of Los Gatos. The earlier service starts at ",
      ],
      [
        /^Christmas Eve worship service at the Presbyterian Church of Los Gatos\. A second service is held at /g,
        "This is the earlier Christmas Eve worship service at the Presbyterian Church of Los Gatos. The later service starts at ",
      ],
      [
        "A New Year's party for kids with games, crafts, special entertainment, and a countdown to noon with an eco-friendly confetti cannon blast.",
        "This New Year's party for kids features games, crafts, and special entertainment. The countdown to noon ends with a blast from an eco-friendly confetti cannon.",
      ],
      [
        "AIA year-end giving event with Mayor Matt Mahan as chief guest, benefiting Loaves and Fishes. An RSVP link is provided.",
        "AIA's year-end event benefits Loaves and Fishes. Mayor Matt Mahan is the guest of honor. Use the link to RSVP.",
      ],
      [
        "4th annual holiday market from San José Made with 250+ makers, artists, designers and bakers, plus a Mini Cat Town Kitten Lounge. " +
          "Free admission, all ages. Runs Dec 12-13, 11 AM-6 PM each day.",
        "San José Made's 4th annual holiday market features 250+ makers, artists, designers, and bakers, plus the Mini Cat Town Kitten Lounge. " +
          "Market admission is free for all ages. The market runs Dec. 12–13 from 11 AM to 6 PM each day.",
      ],
      [
        "Stanford hosts Sacramento State, Washington and Arizona State for Senior Day.",
        "Stanford hosts Sacramento State, Washington, and Arizona State for Senior Day.",
      ],
      [
        "The Glenn Miller Orchestra performs its timeless hits along with holiday favorites. Ticketed.",
        "The Glenn Miller Orchestra plays its classic hits and holiday favorites. Tickets are required.",
      ],
      [
        "A 55-minute introduction to ballet designed especially for young children. Ticketed.",
        "This 55-minute performance introduces young children to ballet. Tickets are required.",
      ],
      [
        "A sing-along of Handel's Messiah with a full orchestra, where the audience is the chorus and anyone can sing the solos. " +
          "Covers all of Part 1 plus selections from Parts 2 and 3, including the Hallelujah Chorus.",
        "Sing Handel's Messiah with a full orchestra. The audience sings the choruses, and anyone can sing a solo. " +
          "The program includes all of Part 1 and selections from Parts 2 and 3, including the Hallelujah Chorus.",
      ],
      ["Supplies are first-come, first-served.", "Supplies are available on a first-come, first-served basis."],
      [
        "Puppet Art Theater group performs a puppet show of Jack and the Beanstalk. Attendance is limited and first-come, first-served.",
        "Puppet Art Theater performs Jack and the Beanstalk. Seating is limited and available on a first-come, first-served basis.",
      ],
      [/^Free final Palo Alto Art Walk of 2026\./g, "The final Palo Alto Art Walk of 2026 is free."],
      [
        "Student-run event led by Irvington High School's Academic Pathways Initiative, with seven hands-on activity stations " +
          "where families explore careers like doctor, engineer, coder, and lawyer.",
        "Irvington High School students from the Academic Pathways Initiative lead seven hands-on stations " +
          "where families can explore what doctors, engineers, coders, and lawyers do.",
      ],
      [
        "Storytime reading of Raffi's Baby Beluga, about a playful baby whale splashing and singing with ocean friends.",
        "Storytime features Raffi's Baby Beluga. In the story, a playful baby whale splashes and sings with ocean friends.",
      ],
      [
        /^A light and sound show with snow flurries every (\d+ minutes?) each night, starting at (\d{1,2}:\d{2}) pm, plus a glowing sphere tree for photos and Snowman Hot Chocolate\. Runs nightly through /gi,
        "A light and sound show brings snow flurries every $1, starting at $2 PM each night. Take photos by the glowing sphere tree and enjoy Snowman Hot Chocolate. The show runs through ",
      ],
      [
        "Oath of office for Mayor-elect Karen Hardy and Councilmembers-elect Kimberley Williams (District 2) and Eric Crutchlow (District 3), plus recognition of outgoing Mayor Lisa Gillmor and Councilmembers Raj Chahal and Karen Hardy.",
        "Mayor-elect Karen Hardy and Councilmembers-elect Kimberley Williams (District 2) and Eric Crutchlow (District 3) will take the oath of office. The city will also recognize outgoing Mayor Lisa Gillmor and Councilmembers Raj Chahal and Karen Hardy.",
      ],
      [
        "Held during the regular Council Meeting, open to the public, and no RSVP is required.",
        "The ceremony takes place during the regular City Council meeting. The public is welcome, and no RSVP is required.",
      ],
      [
        "Kids in grades K-8 get 10 minutes of one-on-one reading time with a Canine Companions therapy dog. Registration is required, for one time slot only. The start time isn't listed in the email; the date is the third Tuesday of December, matching the subject's 'next week'.",
        "Kids in grades K–8 get 10 minutes of one-on-one reading time with a Canine Companions therapy dog. Each child must register for one time slot.",
      ],
      [
        "The Library's Cookbook Club hosts its first-ever Cookbook Swap. The monthly club meeting is not happening this month.",
        "The library's Cookbook Club hosts its first cookbook swap in place of its regular meeting this month.",
      ],
      [
        "Beginning-level English as a Second Language class for adults 18 and older who speak little to no English, focused on practical speaking for work and daily life.",
        "This beginner class in English as a second language is for adults 18 and older who speak little or no English. Practice speaking English for work and daily life.",
      ],
      [
        "A high school student volunteer teaches older adults the emergency features on iPhone and Android phones, including SOS calls, emergency contacts, and Medical ID.",
        "A high school student volunteer shows older adults how to use emergency features on iPhone and Android phones, including SOS calls, emergency contacts, and Medical ID.",
      ],
      [
        "Bring your own device if you'd like hands-on practice; registration is not required.",
        "Bring your own device if you'd like hands-on practice. No registration is required.",
      ],
      [
        "Free, loosely supervised drawing session in the galleries for all ages and skill levels, with all materials provided.",
        "Drop in for a free, loosely supervised drawing session in the galleries. All ages and skill levels are welcome. All materials are provided.",
      ],
      [
        "For children 2nd grade and up; first-come, first-served.",
        "For children in 2nd grade and up. Space is first come, first served.",
      ],
      [
        /(For children in \d+(?:st|nd|rd|th) grade and up\.) Space is first[- ]come, first[- ]served\./g,
        "$1 Spots are available on a first-come, first-served basis.",
      ],
      [
        /^(Stanford women's lacrosse (?:closes its \d{4} home schedule against Virginia|hosts national runner-up North Carolina)\.) The start time was not given in the email\.$/g,
        "$1",
      ],
      [
        "British Invasion legend Peter Asher performs songs from Peter & Gordon while sharing firsthand stories from his six-decade career in music, joined by Robert Berry and Aubrey Richmond.",
        "British Invasion musician Peter Asher performs songs from Peter & Gordon and shares firsthand stories from his six-decade music career. Robert Berry and Aubrey Richmond join him.",
      ],
      [
        "Beginner-friendly workshop on car basics, including handling a flat tire, an overheating engine, a flashing check engine light, and a dead key fob.",
        "This beginner-friendly workshop covers what to do when you get a flat tire, your engine overheats, your check engine light flashes, or your key fob dies.",
      ],
      [
        "Screening of Frank Capra's 1946 holiday classic, with an introduction and post-film discussion led by film studies professor Christina Wright.",
        "Film studies professor Christina Wright introduces Frank Capra's 1946 holiday classic and leads a discussion after the screening.",
      ],
      [
        "Kid-friendly Stanford vs. Pacific game. The Cardinal Kids Zone on the south concourse runs 12-1 PM with pop-a-shot hoops, sign making, a photobooth, face painting and a free fidget toy while supplies last.",
        "Stanford hosts Pacific for a kid-friendly basketball game. The Cardinal Kids Zone on the south concourse is open from 12 PM to 1 PM for pop-a-shot hoops, sign making, a photo booth, and face painting. Free fidget toys are available while supplies last.",
      ],
      [
        "Holiday lights walk-through with food trucks, family activity zones, photo opportunities, live entertainment, a holiday market, and a drone light show (weather permitting). Each person, including children ages 3 and under, needs a ticket.",
        "The holiday lights walk-through features food trucks, family activity zones, photo opportunities, live entertainment, and a holiday market. A drone light show is also planned, weather permitting. Every guest needs a ticket, including children ages 3 and under.",
      ],
      [
        "Weekly farmers' market, held rain or shine, with winter produce, baked goods, prepared foods and other vendors.",
        "The weekly farmers' market runs rain or shine, with vendors selling winter produce, baked goods, prepared foods, and more.",
      ],
      [
        "Advance registration is strongly recommended, walk-ins are welcome as space permits, and each tour is limited to 20 participants.",
        "Advance registration is strongly recommended. Walk-ins are welcome as space permits. Each tour is limited to 20 participants.",
      ],
      [
        "Guided, observation-based tour of the exhibition a small ocean swallowed, exploring how artists see water as a model of interconnectivity. Free with Museum admission.",
        'Take a guided, observation-based tour of the exhibition "a small ocean swallowed" to explore how artists see water as a model of interconnectivity. The tour is included with museum admission.',
      ],
      [
        "live acoustic holiday music from 4-6 PM",
        "live acoustic holiday music from 4 to 6 PM",
      ],
      [
        "Admission is $5 general, free for members, Los Gatos residents, and youth.",
        "General admission is $5. Members, Los Gatos residents, and youth get in free.",
      ],
      [
        "Evening performance of loud electronic music and physical performance by the duo Xina Xurner and Tzotzona, with visuals by Christopher Richmond.",
        "The duo Xina Xurner combines loud electronic music with physical performance. The evening also features Tzotzona and visuals by Christopher Richmond.",
      ],
      [
        "Marci Kwon, Co-Director of the Asian American Art Initiative,",
        "Marci Kwon, co-director of the Asian American Art Initiative,",
      ],
      [
        "as part of the library's Online Author Talk series. It can be watched live on this date, or as a recording any time afterward.",
        "as part of the library's Online Author Talk series. Watch the talk live on the scheduled date or view the recording any time afterward.",
      ],
      [
        /Broadway San Jose presents the touring musical comedy Mrs\. Doubtfire, based on the film, ([A-Z][a-z]+ \d{1,2})[-–](\d{1,2}, \d{4})\./g,
        "From $1 to $2, Broadway San Jose presents Mrs. Doubtfire, a touring musical comedy based on the film.",
      ],
      [
        /Tickets go on sale to the general public ([A-Z][a-z]+ \d{1,2}, \d{4}) at /g,
        "Tickets go on sale to the general public on $1, at ",
      ],
      [/(Tickets go on sale to the general public on [A-Z][a-z]+ \d{1,2}, \d{4}, at \d+) pm PST\./g, "$1 PM PST."],
      ["photos with Santa, kids activities, a new holiday train ride", "photos with Santa, activities for kids, a new holiday train ride"],
      [
        "The tree is lit at 6:50 p.m., and the 2026 Honorary Tree Lighter, Andy Ratermann, is recognized by the Mayor.",
        "The tree lighting is at 6:50 p.m. The mayor will recognize Andy Ratermann, the 2026 honorary tree lighter.",
      ],
      [
        "Family-friendly 5K run/walk and a Kids Dash for children ages 5 and younger, with awards, sponsor booths, and activities.",
        "Families can run or walk the 5K, and children ages 5 and younger can join the Kids Dash. The event includes awards, sponsor booths, and activities.",
      ],
      [
        "Registration prices are $35 for the 5K, $15 for the Kids Dash, and $90 for a family of 4, and increase on 2/14/2027.",
        "Registration costs $35 for the 5K, $15 for the Kids Dash, and $90 for a family of 4. Prices increase on 2/14/2027.",
      ],
      [
        "Free Pacific Art League workshop on making ornaments from book pages, held at the Huddle at Google Visitor Experience.",
        "Make ornaments from book pages in this free Pacific Art League workshop at the Huddle at Google Visitor Experience.",
      ],
      [
        "One-day workshop on painting watercolor holiday cards and decor, taught by Robert Dvorak and Kelly Hughes.",
        "Robert Dvorak and Kelly Hughes teach this one-day workshop on painting watercolor holiday cards and decor.",
      ],
      [
        "Comedy show by Irish-born David Nihill that mixes observational storytelling with books he's read. Part of the 2026-27 Carriage House Performing Arts Series.",
        "Irish-born comedian David Nihill mixes observational storytelling with riffs on books he's read. The show is part of the 2026-27 Carriage House Performing Arts Series.",
      ],
      [
        "Opening of NUMU's annual juried Santa Clara County high school art exhibition, themed 'What We Carry.'",
        "NUMU opens 'What We Carry,' its annual juried exhibition of art by Santa Clara County high school students.",
      ],
      [
        "The Silicon Valley Youth Harp Ensemble plays songs of the season. Free with Museum admission.",
        "The Silicon Valley Youth Harp Ensemble plays songs of the season. The concert is included with museum admission.",
      ],
      [
        "The Saint Michael Trio's talk-and-performance \"informance\" on Beethoven, built around his Archduke Trio.",
        "The Saint Michael Trio presents an \"informance\" on Beethoven that combines a talk with a performance of his Archduke Trio.",
      ],
      [
        /Holiday gift market with (\d+\+) South Bay artisans, live creative process demos, and fresh inventory, set downtown on Castro Street\./g,
        "This holiday gift market brings $1 South Bay artisans, new items, and live demonstrations of how the work is made to downtown Castro Street.",
      ],
      [
        /This holiday gift market brings (\d+\+) South Bay artisans, new items, and live demonstrations of how the work is made to downtown Castro Street\./g,
        "This holiday gift market on downtown Castro Street features $1 South Bay artisans, new items to browse, and live craft demonstrations.",
      ],
      [
        /Two-day oil portrait workshop with Dustin Adamson, meeting Thursdays December (\d+) and (\d+), (\d{1,2}(?::\d{2})? [ap]\.m\.)[–-](\d{1,2}(?::\d{2})? [ap]\.m\.) The fee is/g,
        "Dustin Adamson leads a two-day oil portrait workshop on Thursdays, December $1 and $2, from $3 to $4 The fee is",
      ],
      [
        /^Charm bracelet making workshop with Em Sweet for ages (\d+) and up\./g,
        "Make a charm bracelet with Em Sweet in a workshop for ages $1 and up.",
      ],
      [
        "Seniors 55+ can have hot cocoa and casual conversation with Mountain View police officers, with pool and ping pong available. There is no formal agenda.",
        "Adults 55 and up can sip hot cocoa and chat with Mountain View police officers. Pool and ping-pong are available, and there is no formal agenda.",
      ],
      [
        "Holiday evening for ages 55+ with a DJ, dancing, and light refreshments. Festive attire is encouraged.",
        "This holiday gala for ages 55 and up features a DJ, dancing, and light refreshments. Festive attire is encouraged.",
      ],
      [
        "Festival of Lights gathering for ages 55+ led by the Chabad Jewish Center of Mountain View. It includes holiday crafts, dreidel spinning, songs, treats, and a menorah lighting demonstration.",
        "The Chabad Jewish Center of Mountain View leads this Festival of Lights gathering for ages 55 and up. The celebration includes holiday crafts, dreidel spinning, songs, treats, and a menorah-lighting demonstration.",
      ],
      [
        "Drop-off evening for children ages 3-5 with themed activities, games, a movie, and pizza dinner while parents get a night out.",
        "Drop off children ages 3 to 5 for an evening of themed activities, games, a movie, and a pizza dinner.",
      ],
      [
        "Six-time Grammy winner Samara Joy performs an evening show presented by San Jose Jazz, on the theatre's 100th anniversary weekend. " +
          "Lobby doors open at 6:30 PM. Presale starts Dec 3 and general on-sale is Dec 8.",
        "Six-time Grammy winner Samara Joy performs an evening show presented by San Jose Jazz during the theatre's 100th anniversary weekend. " +
          "Lobby doors open at 6:30 PM. The presale starts December 3, and public ticket sales start December 8.",
      ],
      [
        "Free community ornament-making workshop hosted by Pacific Art League at the Huddle at Google Visitor Experience.",
        "Pacific Art League hosts this free community ornament-making workshop at the Huddle at Google Visitor Experience.",
      ],
      [
        "bring an unwrapped toy (newborn to 12 years old) and drop it off at the doors",
        "bring an unwrapped toy for a child age 12 or younger and drop it off at the doors",
      ],
      [
        "Beginner-friendly, hands-on workshop on what computers are, their hardware and software, and how to navigate the desktop, open programs and manage files. Includes a Q&A session.",
        "This hands-on workshop introduces computers, hardware, and software. Beginners learn to navigate the desktop, open programs, and manage files. The workshop includes a Q&A.",
      ],
      [
        /Four (\d+-hour) sessions \(Dec (\d+), (\d+), (\d+) and (\d+), (\d+)-(\d+) p\.m\.\) from nonprofit Tech Exchange covering email, safe internet searching, Google tools and low-cost internet plans\./g,
        "Tech Exchange, a nonprofit, offers four $1 sessions covering email, safe internet searching, Google tools, and low-cost internet plans. The sessions run Dec. $2, $3, $4, and $5 from $6 to $7 p.m.",
      ],
      [
        "Stanford Live presents the 5th annual Poetry Live!, an evening of spoken word poetry featuring poets ",
        "Stanford Live presents the 5th annual Poetry Live! The evening of spoken-word poetry features ",
      ],
      [
        /Holiday breakfast with a photo with Santa\. Tickets are (\$\d+(?:\.\d{2})?) per person, and children (\d+) and under are free and do not need a ticket\./g,
        "Have a holiday breakfast and get a photo with Santa. Tickets are $1 per person. Children $2 and under get in free and don't need a ticket.",
      ],
      [
        "hosts an open studio for high school teens. Bring your own art project or join a community project, with music and snacks.",
        "hosts an open studio for high school students. Bring your own art project or join a community project. There will be music and snacks.",
      ],
      [
        "Volunteer-run tour of one public and four historic Santa Clara homes decorated for the holidays, hosted by the Historic Preservation Society of Santa Clara.",
        "The Historic Preservation Society of Santa Clara hosts this volunteer-run tour of four historic private homes and one public site. The homes are typically decorated for the holidays.",
      ],
      [
        "Camila Fernández, a powerful voice in mariachi and Mexican regional traditions, blends elegance and tradition with contemporary pop and R&B influences. A solo performance by the sole female heir of the Fernández dynasty.",
        "Camila Fernández, the sole female heir of the Fernández dynasty, blends mariachi and other regional Mexican music with contemporary pop and R&B in this solo show.",
      ],
      [
        "Holiday social with treats to learn about the adult literacy program and meet learners and tutors.",
        "Enjoy holiday treats, learn about the adult literacy program, and meet learners and tutors.",
      ],
      [
        /^Holiday movie afternoon at The View Teen Center screening (Home Alone|The Grinch), with popcorn\./g,
        'The View Teen Center screens "$1" and offers popcorn at this holiday movie afternoon.',
      ],
      [
        "Teen team-challenge night with music, creativity, friendly competition, prizes, and snacks.",
        "Teens team up for creative challenges and friendly competition. The evening includes music, prizes, and snacks.",
      ],
      [
        "A teen-led workshop on climate change and biomimicry, looking at adaptations in plants and animals and how scientists and engineers use them to create more sustainable technologies.",
        "In this teen-led workshop on climate change and biomimicry, learn how scientists and engineers use plant and animal adaptations to create more sustainable technologies.",
      ],
      [
        "Geared toward elementary and middle school aged students.",
        "The workshop is geared toward students of elementary and middle school age.",
      ],
      [
        "Adults-only social session for knitters and crocheters to work on their own projects; no formal instruction. Bring your own supplies. Registration is not required, and tables are first-come, first-served.",
        "Adults can work on their own knitting or crochet projects and socialize. There's no formal instruction. Bring your own supplies. Registration is not required. Tables are first come, first served.",
      ],
      [
        /Concert by YEGE Guzheng Ensemble, a local Bay Area group playing the guzheng, a traditional Chinese plucked zither\./gi,
        "The Bay Area's YEGE Guzheng Ensemble plays the guzheng, a traditional Chinese plucked zither.",
      ],
      [
        "The City's Rent Stabilization Division offers Mountain View tenants housing resources, 1-on-1 support to reduce evictions, and referrals to community partner services.",
        "The city's Rent Stabilization Division offers Mountain View tenants housing resources, one-on-one support to reduce evictions, and referrals to services from community partners.",
      ],
      [
        "SJMA's After Hours evening program, titled Maximalist. Free.",
        "Maximalist is a free After Hours program at the San José Museum of Art.",
      ],
      [
        "A family tour of the museum's galleries led with a naturalist's perspective. Free with Museum admission.",
        "See the museum's galleries from a naturalist's perspective on a guided family tour. The tour is included with museum admission.",
      ],
      [
        "Live holiday harp music at the museum. Free with Museum admission.",
        "Hear live holiday harp music at the museum. The concert is free with museum admission.",
      ],
      [
        'The Town\'s annual winter celebration, with balloon artists, pictures with Santa, and performances by Fisher Middle School Strings and Encore Choir and The Harker School\'s "Downbeat" Choir.',
        "The town's annual winter celebration features balloon artists and pictures with Santa. Fisher Middle School's Chamber Strings and Encore will perform, along with The Harker School's Downbeat Show Choir.",
      ],
      ["visits Maples Pavilion in the Cardinal's December homestand.", "visits Maples Pavilion during Stanford's December homestand."],
      [
        /^Holiday-themed programming at Children's Discovery Museum running ([A-Z][a-z]+ \d{1,2} through [A-Z][a-z]+ \d{1,2})\. The newsletter gives no daily times or other details\.$/g,
        "The Children's Discovery Museum offers holiday-themed activities from $1.",
      ],
      [
        /^(The Saratoga Chamber of Commerce hosts a wine stroll through the shops and restaurants of Historic Saratoga Village on the evening of November 27\.) Tickets are sold through Eventbrite\./g,
        "$1 Advance tickets are sold through Eventbrite.",
      ],
      [
        /^Saratoga Chamber of Commerce wine stroll through the shops and restaurants of Historic Saratoga Village, held during the afternoon and evening holiday kickoff\. Tickets are sold through Eventbrite\./g,
        "The Saratoga Chamber of Commerce hosts a wine stroll through the shops and restaurants of Historic Saratoga Village " +
          "as part of the afternoon and evening holiday kickoff. Advance tickets are sold through Eventbrite.",
      ],
      [
        "Drop-in free play board games for all ages, including strategy, family-friendly and card games, first-come, first-served. Registration is not required, but space is limited.",
        "Drop in for free board and card games, including strategy and family-friendly games. All ages are welcome. No registration is required. Space is limited and available on a first-come, first-served basis.",
      ],
      [
        /^Annual County ceremony marking Human Rights Day, with the theme "Making Humanity Together\." It celebrates the Universal Declaration of Human Rights\.$/g,
        "The county's annual ceremony marks Human Rights Day and celebrates the Universal Declaration of Human Rights. The theme is \"Making Humanity Together.\"",
      ],
      [
        /^Free (\d+)-minute 1-on-1 sessions with a Technology Consultant who speaks English and Korean, covering help with iPhone, iPad, or Android photos, apps, and settings\./g,
        "Get free $1-minute one-on-one help with photos, apps, and settings on an iPhone, iPad, or Android device. The technology consultant speaks English and Korean.",
      ],
      [
        "Holiday festivities begin in Historic Saratoga Village with Candy Cane Village, part of the kickoff to the holiday season.",
        "Candy Cane Village opens the holiday festivities in Historic Saratoga Village.",
      ],
      [
        "Annual holiday tree lighting in Blaney Plaza, part of the holiday festivities in Historic Saratoga Village.",
        "The annual tree lighting takes place at Blaney Plaza during Historic Saratoga Village's holiday festivities.",
      ],
      [
        "NUMU is seeking volunteers for its community table at the Magical Memories event, helping with set-up, breakdown, and craft management.",
        "New Museum Los Gatos is seeking volunteers to set up, run, and take down its community craft table at Magical Memories.",
      ],
      [
        /The Quakes lead the best-of-3 series (\d+-\d+) and can clinch with a win\. The match kicks off at (\d{1,2}:\d{2} [ap]\.m\.) PT in Houston\./g,
        "The Quakes lead the best-of-three series $1 and can clinch it with a win. The match in Houston kicks off at $2 Pacific time.",
      ],
      ["Shifts run 12:30-2 PM, 2-4 PM, and 4-5:30 PM.", "Shifts run 12:30–2 PM, 2–4 PM, and 4–5:30 PM."],
      [
        /^Annual Christmas Tea (?:starting in the sanctuary with a performance by the Mountain View High School Madrigal Choir, (?:followed by|then)|with a performance by the Mountain View High School Madrigal Choir in the sanctuary, followed by) homemade treats in the Social Hall\./g,
        "The annual Christmas Tea begins in the sanctuary with a performance by the Mountain View High School Madrigal Choir. Homemade treats follow in the Social Hall.",
      ],
      [
        "Volunteers of all ages put up Christmas lights and decorations on the church campus. Warm drinks and treats are provided, with indoor and outdoor tasks.",
        "Volunteers of all ages can help put up Christmas lights and decorations on the church campus. Tasks are available indoors and outdoors. Warm drinks and treats will be provided.",
      ],
      [
        "In-gallery electroacoustic performance in which sound artist Sholeh Asgary mixes the sound of flowing water from a water clock with deconstructed Persian lamentation songs.",
        "In this electroacoustic gallery performance, sound artist Sholeh Asgary mixes the sound of water flowing through a water clock with deconstructed Persian lamentation songs.",
      ],
      [
        "Runs 25–40 minutes; free with museum admission. Advance registration is required and each performance is capped at 20 tickets; late entry is not allowed.",
        "The 25–40-minute performance is included with museum admission. Advance registration is required. Each performance is limited to 20 tickets. Entry closes when the performance starts.",
      ],
      [
        /\bFree for Triton members, (\$\d+(?:\.\d{2})?) suggested donation for non-members\./g,
        "Admission is free for Triton members. The museum suggests a $1 donation for nonmembers.",
      ],
      ["Free admission and all ages are welcome; cash is recommended because many vendors may not accept cards.", "Admission is free and all ages are welcome. Cash is recommended because many vendors may not accept cards."],
      [
        "Annual holiday toy drive where families who donate a toy get a fire truck ride around the block. Also features",
        "Families who donate a toy at this annual holiday drive get a fire truck ride around the block. The event also features",
      ],
      ["a cookie decorating table, and a letters to Santa booth.", "a cookie-decorating table, and a letters-to-Santa booth."],
      [
        "The Saint Michael Trio's comic program about their \"Musical Attention Deficit Disorder,\" racing through the centuries from Beethoven to the blues.",
        "The Saint Michael Trio races through the centuries from Beethoven to the blues in a comic program about what they call \"Musical Attention Deficit Disorder.\"",
      ],
      ["Jack West performs Guitars On Life.", ""],
      ["Free community event for the branch's 20th anniversary.", "This free community event marks the branch's 20th anniversary."],
      [/\bCvmf\b/g, "CVMF"],
      ["against 'the Tigers'.", "against 'the Tigers.'"],
      [/(\bThe newsletter calls [A-Z][a-z]+ \d{1,2}, \d{4})(?= a (?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b)/g, "$1,"],
      ["landlord/tenant law questions", "landlord / tenant law questions"],
      [
        /Free in-person, one-on-one help with landlord\/tenant questions from the nonprofit Project Sentinel\. First[- ]come, first[- ]served, and open to all Santa Clara County residents\./g,
        "The nonprofit Project Sentinel offers free, in-person, one-on-one help with landlord-tenant questions. All Santa Clara County residents are welcome. Help is first come, first served.",
      ],
      [/\bImax\b/g, "IMAX"],
      [/\bEBT\/Snap benefits\b/g, "EBT/SNAP benefits"],
      ["Mpsf Championship", "MPSF Championship"],
      ["streamed on Accnx.", "streamed on ACCNX."],
      ["The 5th annual Poetry Live! Spoken word event featuring poets", "The 5th annual Poetry Live! spoken word event features poets"],
      ["Paint clay diya, the small oil lamps", "Paint clay diyas, the small oil lamps"],
      ["similar to Bingo.", "similar to bingo."],
      ["Drone programming program using Python at the", "Drone programming with Python at the"],
      ["personal readiness, employee vs. Owner trade-offs", "personal readiness, employee vs. owner trade-offs"],
      ["the Jeopardy! Quiz show.", "the Jeopardy! quiz show."],
      ["winter Let's Work! Program,", "winter Let's Work! program,"],
      ["Proof of residency is required, there is a limit of", "Proof of residency is required; there is a limit of"],
      ["while supplies last, there's a photo booth", "while supplies last; there's a photo booth"],
      [/\b(For ages \d+(?:-\d+)?\+?), all levels welcome, \$/g, "$1. All levels are welcome. The cost is $"],
      ["All levels welcome, $", "All levels are welcome. The cost is $"],
      ["Raindrop Plop! By", "Raindrop Plop! by"],
      [/(\b[ap]\.m\.) proceeds support Library programs and literacy\./g, "$1 Proceeds support Library programs and literacy."],
      [
        "Warm drinks and treats are provided, with indoor and outdoor tasks.",
        "There are indoor and outdoor tasks. Warm drinks and treats are provided.",
      ],
      [
        "An annual service for those with a weary or hurting heart during the holidays, with Scripture, music, prayers, and candles of remembrance.",
        "This annual service is for anyone feeling weary or hurting during the holidays. It includes Scripture, music, prayers, and candles of remembrance.",
      ],
      [
        "Storytime reading of Kim Norman's Ten on the Sled, part of the museum's weekly Tuesday all-ages storytime.",
        "Kim Norman's Ten on the Sled is the featured book at the museum's weekly Tuesday storytime for all ages.",
      ],
      [
        "Stanford women's lacrosse opens its 2027 regular season at home against Stony Brook. The team is coming off " +
          "its first NCAA Quarterfinals trip.",
        "Stanford women's lacrosse opens its 2027 regular season at home against Stony Brook. Stanford is coming off " +
          "its first NCAA quarterfinal appearance.",
      ],
      [
        "Chip Davis's Mannheim Steamroller performs its Christmas classics in the group's distinctive sound.",
        "Chip Davis's Mannheim Steamroller performs its Christmas classics.",
      ],
      ["Volunteers help remove non-native invasive plants from Quarry Park.", "Help remove invasive non-native plants from Quarry Park."],
      [
        /Festive evening with music, games, sing-alongs, dancing, and photos with Santa, for ages (\d+ to \d+)\./g,
        "Children ages $1 can enjoy an evening of music, games, sing-alongs, dancing, and photos with Santa.",
      ],
      [
        "Holiday breakfast in pajamas with kids' crafts and photos with Santa.",
        "Wear your pajamas to a holiday breakfast with kids' crafts and photos with Santa.",
      ],
      [
        /Senior Center day trip for ages (\d+) and up to see San Francisco Ballet's The Nutcracker\. Costs (\$\d+) for residents and (\$\d+) for nonresidents; lunch not included\./g,
        "The Senior Center offers a day trip for people ages $1 and up to see San Francisco Ballet's The Nutcracker. " +
          "The trip costs $2 for residents and $3 for nonresidents. Lunch is not included.",
      ],
      [
        "Cozy winter storytime featuring pop-up books donated by William Ray, followed by time to explore a winter-themed pop-up book collection. " +
          "Each child takes a pop-up book home while supplies last; blankets and stuffies welcome.",
        "Storytime features pop-up books donated by William Ray. Afterward, explore the winter pop-up book collection. " +
          "Each child can take home a pop-up book while supplies last. Blankets and stuffies are welcome.",
      ],
      [
        /Volunteers must be (\d+) or older to participate independently, and ages (\d+[-–]\d+) must be accompanied by an adult\./g,
        "Volunteers ages $1 and older can work independently. An adult must accompany volunteers ages $2.",
      ],
      [
        "Registration closes three days before the workday or when full.",
        "Registration closes three days before the workday or when all spots are filled.",
      ],
      [
        "Bilingual storytime in English and Spanish with stories, songs, rhymes, fingerplays and movement for children.",
        "Children can sing, move, and enjoy stories, rhymes, and fingerplays in English and Spanish.",
      ],
      [
        "Grownups can pick up tips for early literacy, and families are invited to stay afterward to play with blocks and toys.",
        "Grown-ups can pick up early literacy tips. Families can stay afterward to play with blocks and toys.",
      ],
      [
        "Free drop-in crafts for children and their families, where kids make something to take home. Supplies are limited. Hosted " +
          "with the Santa Clara County Homesteaders 4-H Youth Development Program.",
        "Children and their families can drop in to make a free craft to take home. The Santa Clara County Homesteaders 4-H Youth " +
          "Development Program co-hosts the event. Supplies are limited.",
      ],
      [
        "Stanford women's basketball hosts Arizona State with pregame holiday photo ops, in-game contests and a Toy Drive (bring a " +
          "new, unwrapped toy to the gates).",
        "Stanford's women's basketball team hosts Arizona State. Take holiday photos before the game and enter contests during " +
          "play. For the toy drive, bring a new, unwrapped toy to the gates.",
      ],
      [
        "Fans can get up to two free kids' tickets with the purchase of a paid adult ticket.",
        "Fans can get up to two free kids' tickets with each paid adult ticket.",
      ],
      [
        "Make ornaments from book pages in this free Pacific Art League workshop at the Huddle at Google Visitor Experience.",
        "Pacific Art League hosts a free workshop in The Huddle at Google Visitor Experience. Learn to make ornaments from book pages.",
      ],
      [
        /Teen presenters lead a hands-on anatomy session for kids on how bones, joints, the brain, spinal cord, and nerves work together, with a short lecture followed by activities\. For children in (\d+(?:st|nd|rd|th)) grade and up\./g,
        "Teens give a short talk on how bones, joints, the brain, the spinal cord, and nerves work together. Hands-on activities follow. The program is for children in $1 grade and up.",
      ],
      [
        /Free after-hours showcase of (\d+–\d+) projection-based interactive artworks by San José State University ART (\d+) students, themed around neurons and networks, with music by Column\./g,
        "This free after-hours showcase features $1 interactive works of projection art by San José State University ART $2 students. The works explore neurons and networks. Column provides the music.",
      ],
      [
        "In-person community meeting for residents to share feedback on San José's search for a new Parks, Recreation, and Neighborhood Services Director.",
        "At this in-person meeting, residents can share their views on San José's search for a new Parks, Recreation, and Neighborhood Services Director.",
      ],
      [
        "A monthly book club for people practicing English reading, speaking, and listening. This session discusses",
        "Practice reading, speaking, and listening in English at this monthly book club. The group will discuss",
      ],
      [
        /In-person ink painting workshop led by Mei-Ying Dell'Aquila celebrating the Year of the Ram\. For ages (\d+)\+\. All levels are welcome\./g,
        "Mei-Ying Dell'Aquila leads an in-person ink painting workshop celebrating the Year of the Ram. Participants ages $1 and up are welcome at any skill level.",
      ],
      [
        "In-person book discussion of Factfulness by Hans Rosling. Copies can be picked up at the Senior Center front desk.",
        "Join an in-person book discussion of 'Factfulness' by Hans Rosling. You can pick up a copy at the Senior Center front desk.",
      ],
      [
        /Holiday craft morning for kids ages (\d+)-(\d+), including designing ornaments, customizing a stocking and making a snow globe\. Registration required\./g,
        "Kids ages $1–$2 can design ornaments, customize a stocking, and make a snow globe at this morning workshop. Registration is required.",
      ],
      [
        /Chef Michele demonstrates how to make classic brown butter chocolate chip cookies\. For ages (\d+) and up\./g,
        "Chef Michele shows people ages $1 and up how to make classic brown butter chocolate chip cookies.",
      ],
      [
        /Kawaii-style winter art workshop for ages (\d+)-(\d+) with Ava Xiaosy Chen\. All materials included\./g,
        "Ava Xiaosy Chen leads a kawaii-style winter art workshop for ages $1–$2. All materials are included.",
      ],
      [
        "The Los Gatos Library Nature Book Club discusses 'The Blue Hours' by Stephanie Krzywonos, a memoir of life in Antarctica.",
        "The Los Gatos Library Nature Book Club discusses 'The Blue Hours,' Stephanie Krzywonos's memoir of life in Antarctica.",
      ],
      [
        "The Monday Morning Book Club discusses Felicia's Journey by William Trevor, with Linda presenting.",
        "Linda presents \"Felicia's Journey\" by William Trevor for discussion at the Monday Morning Book Club.",
      ],
      ["Run through downtown streets dressed as Santa Claus.", "Dress as Santa Claus and run through downtown streets."],
      [
        "Annual community event on civil liberties and the Constitution, with the theme \"The Time to Speak Up is Now.\"",
        "The theme of this annual community event on civil liberties and the Constitution is \"The Time to Speak Up is Now.\"",
      ],
      [
        "Home gymnastics meet against North Carolina, themed 'Stanford Sticks Together' as a Campus Day and faculty and staff appreciation event.",
        "Stanford hosts North Carolina for a Campus Day gymnastics meet honoring faculty and staff. The theme is \"Stanford Sticks Together.\"",
      ],
      [
        /A holiday happy hour to meet San Jose professionals and special guests, hosted by the San Jose Downtown Association, Rotary Club of San Jose, (Visit|Team) San Jose and the San Jose Silicon Valley Chamber of Commerce\. Free; RSVP via Eventbrite\./g,
        "Meet San Jose professionals and special guests at a holiday happy hour. The San Jose Downtown Association, Rotary Club of San " +
          "Jose, $1 San Jose, and the San Jose Silicon Valley Chamber of Commerce host the event. Admission is free. RSVP via Eventbrite.",
      ],
      [
        "Exhibition of work by Taiwanese author and illustrator Belle Yang, featuring a distinctive visual language that weaves ink, color, and narrative from personal history, cultural inheritance, and everyday life.",
        "This exhibition features work by Taiwanese author and illustrator Belle Yang. She uses ink and color to tell stories drawn from her personal history, cultural heritage, and everyday life.",
      ],
      ["Chopin's cello sonata. Ticketed.", "Chopin's cello sonata. Tickets are required."],
      [
        "Touring acoustic guitar festival featuring Roxane Elfasci, Minnie Marks, Luca Stricagnoli and Jim Kimo West. Ticketed.",
        "This touring acoustic guitar festival features Roxane Elfasci, Minnie Marks, Luca Stricagnoli, and Jim Kimo West. Tickets are " +
          "required.",
      ],
      [
        "The TRUST team (Trusted Response Urgent Support Team) staffs an information table at the library to explain its mental " +
          "health and substance use crisis support services and resources.",
        "At an information table in the library, the Trusted Response Urgent Support Team (TRUST) explains how it helps people " +
          "facing mental health or substance use crises.",
      ],
      // The provider describes case-by-case assessment and an initial response.
      // https://momentumforhealth.org/trustprogram/
      [
        "TRUST responds to urgent situations without involving law enforcement.",
        "Staff assess each call to decide whether to send a mobile team.",
      ],
      [
        /The Senior Center offers a day trip for people ages (\d+) and up to see San Francisco Ballet's The Nutcracker\./g,
        "People ages $1 and up can join the Senior Center's day trip to see San Francisco Ballet perform \"The Nutcracker.\"",
      ],
      [
        "Leading piano duo Lucas and Arthur Jussen perform two-piano and four-hand rarities",
        "Pianists Lucas and Arthur Jussen perform rarely heard two-piano and four-hand works",
      ],
      [
        "influence on contemporary artists. Free and open to all, with an RSVP link provided.",
        "influence on contemporary artists. The discussion is free and open to everyone. An RSVP link is available.",
      ],
      [
        "Grinch-themed teen evening with a screening of How the Grinch Stole Christmas, green-themed snacks, hot cocoa, holiday crafts, and silly challenges and competitions.",
        "Teens can watch \"How the Grinch Stole Christmas,\" sip hot cocoa, and enjoy green-themed snacks. The evening also includes holiday crafts, silly challenges, and competitions.",
      ],
      [
        "A lightly moderated, adults-only discussion of death and dying over tea and snacks. It is a discussion group, not grief counseling. Registration is not required.",
        "Join a lightly moderated, adults-only discussion of death and dying over tea and snacks. The group does not offer grief counseling. No registration is required.",
      ],
      [
        "Flex College Prep workshop on how AI is changing college admissions, including evolving policies and ethical use in applications. Teens and parents are welcome.",
        "Flex College Prep's workshop explores how AI is changing college admissions. Teens and parents can learn about evolving policies and how to use AI ethically in applications.",
      ],
      [
        "Fans attending the Stanford vs. San Jose State men's basketball game are invited to bring an unwrapped toy for a child age 12 or younger and drop it off at the doors for the holiday toy drive.",
        "Fans can contribute to the holiday toy drive at the Stanford vs. San Jose State men's basketball game. At the doors, drop off an unwrapped toy for a child age 12 or younger.",
      ],
      [
        "Season-opening home meet against Michigan with kids' concourse activities including face painting, hair glam and a photo booth.",
        "The team opens the season at home against Michigan. Kids can enjoy face painting, hair glam, and a photo booth on the concourse.",
      ],
      [
        "Home gymnastics meet against Cal with a pink tote bag giveaway and post-meet selfies.",
        "The home gymnastics meet against Cal includes a pink tote bag giveaway. Stay for selfies after the meet.",
      ],
      [
        "Men's basketball game against Miami with a Black History Month celebration.",
        "The men's basketball game against Miami includes a Black History Month celebration.",
      ],
      [
        "Home gymnastics meet against NC State with post-meet autographs.",
        "Fans can get autographs after the home gymnastics meet against NC State.",
      ],
      [
        "Alumni-themed men's basketball game against NC State.",
        "The men's basketball team faces NC State in an alumni-themed game.",
      ],
      [
        "Stanford hosts Cal in the regular season finale, the first game for the new Montgomery Cup rivalry trophy honoring longtime coach Mike Montgomery.",
        "Stanford hosts Cal in the regular-season finale. The teams will play for the first Montgomery Cup, a new rivalry trophy honoring longtime coach Mike Montgomery.",
      ],
      [
        "Football-themed men's basketball game against Virginia Tech with a football jersey giveaway.",
        "The football-themed men's basketball game against Virginia Tech includes a football jersey giveaway.",
      ],
    ],
  },
  "SJSU Events": {
    title: [
      [
        "Men's Basketball - San Jose State vs. Long Beach St.",
        "Men's Basketball — San Jose State vs. Long Beach State",
      ],
      ["Msidt Open House", "MSIDT Open House"],
      ["Mlis Open House", "MLIS Open House"],
      [/\bUnlv\b/g, "UNLV"],
      [/^Stack Infrastructure Hiring Event$/g, "STACK Infrastructure Hiring Event"],
    ],
    venue: [
      ["560/Reading Room, 5th Floor, SJSU Special Collections & Archives", "SJSU Special Collections & Archives, Reading Room 560 (5th Floor)"],
    ],
    description: [
      [
        /^(The 4th Annual SJSU Blockchain Tax Conference will take place on Friday, January 29, \d{4}) at /g,
        "$1, at ",
      ],
      [
        'Join the SJSU Symphony Orchestra to close out the end of the Fall semester with Philip Glass\'s mesmerizing Symphony No. 4, "Heroes."',
        'The SJSU Symphony Orchestra closes the fall semester with Philip Glass\'s Symphony No. 4, "Heroes."',
      ],
      [
        "An acclaimed weekly lecture series brings in artists, designers, and critical theorists from around the world, broadening the students' experiential base and complementing local offerings.",
        "The weekly series adds to local arts programming and gives students a chance to hear from artists, designers, and critical theorists from around the world.",
      ],
      [
        "San José State Special Collections & Archives is proud to present the first major exhibit of rare art prints from The Humanities Art Collection.",
        "San José State Special Collections & Archives presents the first major exhibit of rare art prints from the Humanities Art Collection.",
      ],
      [
        "Join us as we celebrate Beethoven's 256th Birthday! Enjoy an open house filled with music, birthday cake, and the timeless spirit of Beethoven himself.",
        "Celebrate Beethoven's 256th birthday at an open house with music and birthday cake.",
      ],
      [
        "Celebrate the Holiday Season with the final SJSU Choirs Concert of the year.",
        "Celebrate the holiday season at the SJSU Choirs' final concert of the year.",
      ],
      [
        "Join the Spartan Marching Band for their end-of-the-year concert on the field at CEFCU Stadium! The Spartan Marching Band is under the direction of Dr. Grant Knox.",
        "The Spartan Marching Band gives its year-end concert on the field at CEFCU Stadium under the direction of Dr. Grant Knox.",
      ],
      [
        "Join the Steinbeck Center for our Fall 2026-2027 Fellow Reading starring Tracy Abeyta, Angela Frances Hui, and one of our past Fellows Rose Himber Howse. This is a free event.",
        "The Steinbeck Center's free fall reading features 2026–2027 fellows Tracy Abeyta and Angela Frances Hui, along with past fellow Rose Himber Howse.",
      ],
      [
        "Performers: Elizabeth Dorman (fortepiano) and Dorian Bandy (violin) Program: TBC All concerts take place at 12:00 and are followed by an informal coffee reception and open-house.",
        "Elizabeth Dorman (fortepiano) and Dorian Bandy (violin) perform at noon, with an informal coffee reception and open house afterward. The program is still to be confirmed.",
      ],
      ["will present highlights from their their new book,", "will present highlights from their new book,"],
      ["Tower Lawn Location Join the 500 Mile Runners", "Location: Tower Lawn. Join the 500 Mile Runners"],
      ["history, culture and artform of Mariachi music.", "history, culture and art form of mariachi music."],
      ["Northern Ca Network", "Northern CA Network"],
      [/^Free Admission$/g, "Admission is free."],
      [
        /^Free Admission featuring selections from Candide · Die Zauberflöte · Pirates of Penzance Patience · Don Pasquale · Il barbiere di Siviglia Don Giovanni · Carousel · Le nozze di Figaro\.?$/giu,
        "Admission is free. The program features selections from Candide, Die Zauberflöte, Pirates of Penzance, " +
          "Patience, Don Pasquale, Il barbiere di Siviglia, Don Giovanni, Carousel, and Le nozze di Figaro.",
      ],
      [
        "An evening of choral music featuring performances from the SJSU Treble Choir, Spartan Glee Club, Vocal Jazz Ensemble, and two a cappella groups The Spartones and Spartan Stellas!",
        "The SJSU Treble Choir, Spartan Glee Club, and Vocal Jazz Ensemble perform alongside The Spartones and Spartan Stellas, two a cappella groups.",
      ],
      [
        "the Saxophone Ensemble for a night of music, led by Professor Michael Hernandez.",
        "the Saxophone Ensemble, led by Professor Michael Hernandez, for a night of music.",
      ],
      [
        "The SJSU Latin Jazz Ensemble will feature a performance of Afro-Latin jazz and popular music repertoires of the US, the Caribbean, and Latin America.",
        "The SJSU Latin Jazz Ensemble will perform Afro-Latin jazz and popular music from the US, the Caribbean, and Latin America.",
      ],
      [
        "Are you ready to establish yourself as a globally recognized HR expert? Want to prepare to earn your SHRM-CP and SHRM-SCP?",
        "Learn about the prep course for the SHRM-CP and SHRM-SCP certification exams.",
      ],
    ],
    blurb: [
      [
        "Hear soprano Morgan Balfour and pianist Melinda Lee Masur perform Beethoven lieder, including the Gellert Lieder, with a lecture by Nicholas Chong of Rutgers University.",
        "Soprano Morgan Balfour and pianist Melinda Lee Masur perform songs by Beethoven, including his Gellert Lieder. Nicholas Chong of Rutgers University gives a lecture.",
      ],
      [
        "Attend a scholar series session featuring Dr. Nicholas Chong, part of the lineup of talks and programs at the Beethoven Center.",
        "Join Dr. Nicholas Chong for a discussion in the Beethoven Center's Scholar Series.",
      ],
      [
        "Watch San Jose State women's basketball take on Nevada in an afternoon college game.",
        "Watch San Jose State's women's basketball team take on Nevada in an afternoon game.",
      ],
      [
        /^Watch San Jose State's men's basketball team host UC Davis in a ([A-Z][a-z]+day) night home game\.$/g,
        "San Jose State hosts UC Davis in men's basketball on $1 night.",
      ],
      [
        "Catch San Jose State men's basketball face UC Davis in an evening college game.",
        "Watch San Jose State's men's basketball team face UC Davis in an evening game.",
      ],
      [
        /^Meet representatives from Stack Infrastructure, a digital infrastructure company, at a hiring event for people looking at job openings\.$/g,
        "Meet representatives from Stack Infrastructure, a digital infrastructure company, and learn about job openings.",
      ],
      [
        "Meet recruiters from a digital infrastructure company and learn about open roles supporting the data centers behind fast-growing tech businesses.",
        "Meet Stack Infrastructure recruiters and learn about jobs supporting data centers for fast-growing tech companies.",
      ],
      [
        "Hear the Takács Quartet perform Beethoven's String Quartet in B-flat major, opus 130, live in a chamber music concert.",
        "Hear the Takács Quartet play Beethoven's String Quartet in B-flat major, opus 130.",
      ],
      [
        "Hear Christmas carols performed on strings in the Sobrato Auditorium at Hammer Theatre Center, in a Candlelight concert of mixed musical styles.",
        "A string quartet plays Christmas carols by candlelight in Hammer Theatre Center's Sobrato Auditorium.",
      ],
      [
        "Walk through an exhibit tracing Silicon Valley LGBTQ+ publications from 1950 to today in the Special Collections reading room.",
        "Visit the Special Collections reading room for an exhibit tracing Silicon Valley's LGBTQ+ publications from 1950 to today.",
      ],
      [
        "See rare art prints spanning 500 years in the first major exhibit drawn from The Humanities Art Collection at SJSU Special Collections.",
        "See rare art prints spanning 500 years in the first major exhibit drawn from the Humanities Art Collection at SJSU Special Collections.",
      ],
      [
        "Tour the Beethoven Center open house, listen to live music, and have a slice of birthday cake for his 256th birthday.",
        "Tour the Beethoven Center, listen to live music, and have a slice of cake at the open house celebrating Beethoven's 256th birthday.",
      ],
      [
        "See Halabi's personal artworks on Holocaust remembrance, loss, and resilience in the DiNapoli Gallery on the second floor of King Library.",
        "Halabi's art explores Holocaust remembrance, loss, and resilience. See the exhibit in King Library's second-floor DiNapoli Gallery.",
      ],
      [
        "Hear the Spartan Marching Band, directed by Dr. Grant Knox, play its end-of-the-year concert on the field at CEFCU Stadium.",
        "Hear the Spartan Marching Band, directed by Dr. Grant Knox, perform its year-end concert on the field at CEFCU Stadium.",
      ],
      ["history, culture and artform of Mariachi music at SJSU's", "history, culture and art form of mariachi music at SJSU's"],
      ["Catch San Jose State's men's basketball team take on", "Watch San Jose State's men's basketball team take on"],
      ["Catch the San Jose State men's basketball team face Lincoln", "Watch San Jose State's men's basketball team face Lincoln"],
      ["Catch San Jose State's women's basketball team face ", "Watch San Jose State's women's basketball team face "],
      ["Catch San Jose State's women's team take on ", "Watch San Jose State's women's team take on "],
      [
        "Catch San Jose State face New Mexico in a Wednesday evening women's college basketball game.",
        "Watch San Jose State face New Mexico in women's college basketball on Wednesday evening.",
      ],
      [
        "Watch San Jose State take on Grand Canyon in a men's college basketball game under the lights.",
        "Watch San Jose State take on Grand Canyon in a men's college basketball game.",
      ],
      [
        "Catch a Wednesday night men's college basketball game as the Spartans host Grand Canyon on their home court in San Jose.",
        "On Wednesday night in San José, the Spartans host Grand Canyon in men's college basketball.",
      ],
      [/\bat Provident Credit Union Event Center\b/g, "at the Provident Credit Union Event Center"],
      ["Hear a Candlelight concert at Hammer Theatre Center built around the title pairing of Queen and ABBA.", "Hear Queen and ABBA songs in a Candlelight concert at Hammer Theatre Center."],
      [
        "Hear Elena Manferdini speak in Inside the Dream Factory, part of the SJSU Art Galleries weekly lecture series with visiting artists and designers.",
        'Hear Elena Manferdini give her talk "Inside the Dream Factory" as part of the weekly SJSU Art Galleries lecture series with visiting artists and designers.',
      ],
      [
        "Drop in at the AI Center for Civic and Social Good in King Library to create during open lab hours.",
        "Drop in to explore and create at the AI Center for Civic and Social Good in King Library.",
      ],
      ["Hear Noelle Henderson perform her senior clarinet recital", "Hear Noelle Henderson give her senior clarinet recital"],
      ["Meet Stack Infrastructure recruiters", "Meet STACK Infrastructure recruiters"],
      [
        "Watch San Jose State host Lincoln in men's college basketball, with the game tipping off in the late afternoon.",
        "San Jose State hosts Lincoln in men's college basketball. Tipoff is in the late afternoon.",
      ],
      [
        "Watch San Jose State take on New Mexico in Mountain West men's basketball from the stands.",
        "Watch San Jose State face New Mexico in a Mountain West men's basketball game.",
      ],
    ],
  },
  "Ticketmaster": {
    title: [
      [/^The Trl Party:/g, "The TRL Party:"],
      [/^San Francisco 49ers v(?:s\.?)? (.+?)\s*[\u0096–]\s*(?=Nfc Championship Game$)/gi, "San Francisco 49ers vs. $1 — "],
      [/^49ers Museum - (?=Nfc Championship Game$)/gi, "49ers Museum — "],
      [/\bNfc Championship Game\b/g, "NFC Championship Game"],
      [/^The TRL Party: The Ultimate 2000's\b/g, "The TRL Party: The Ultimate 2000s"],
      [/^Love in the Club: 2000's\b/g, "Love in the Club: 2000s"],
      ["Uw- Milwaukee Panthers", "UW-Milwaukee Panthers"],
      ["vs. Unlv Rebels Football", "vs. UNLV Rebels Football"],
      [/^The Answer is Murder 2: Trivia Night Meets Murder Mystery$/g, "The Answer Is Murder 2: Trivia Night Meets Murder Mystery"],
    ],
    attendanceNote: [
      [
        "TicketWeb’s calendar lists 8 PM, and Ticketmaster’s event feed lists 9 PM.",
        "TicketWeb's calendar lists 8 PM, and Ticketmaster's event feed lists 9 PM.",
      ],
    ],
    description: [
      [
        /^A new musical comedy about the things we do to stay together\./g,
        "This new musical comedy explores what people do to stay together.",
      ],
      [
        "Earlybirds Club is a dance party designed for women and gender-expansive folks that starts at ",
        "Earlybirds Club is a dance party designed for women and gender-expansive folks. It starts at ",
      ],
      [
        /^Korean rock band ONEWE are returning to the United States for their (\d{4}) ONEWE World Tour 'O! NEW E!\s*volution VI' IN USA!/gi,
        "Korean rock band ONEWE returns to the United States on its $1 'O! New E!volution VI' world tour.",
      ],
      [
        "San Jose Open Mic: When is the Open Mic? Second Wednesday of the month with a few exceptions. Please check our website to confirm.",
        "San Jose Improv usually holds its open mic on the second Wednesday of the month. Check the venue's website to confirm the date.",
      ],
      [
        "By purchasing, you are sharing your contact info and ticket sales data with the NHL and the San Jose Sharks.",
        "When you buy a ticket, you share your contact information and ticket sales data with the NHL and the San Jose Sharks.",
      ],
      [
        /^This event is (\d+) and over\. Any ticket holder unable to present valid identification indicating that they are at least \1 years of age will not be admitted to this event\./g,
        "You must be $1 or older and show valid ID that proves your age to get in.",
      ],
      ["THE International, Award-Winning SMASH-HIT Musical The Bodyguard Is Back!", "The award-winning international musical The Bodyguard returns."],
      ["The Washington Generals and new lineup of rivals", "The Washington Generals and a new lineup of rivals"],
      ["A ticket hold delivery is in effect for this event.", "A ticket delivery hold is in effect for this event."],
      [/^VIP ticket holders receive early entry \+ access to a reserved front section\.?$/g, "VIP ticket holders receive early entry and access to a reserved front section."],
      ["court --hungry for a win, and out to prove it!", "court — hungry for a win and out to prove it!"],
      ["Lineup* Shoreline Mafia SOB", "Lineup: Shoreline Mafia SOB"],
      ["Kai Bandz Ny Ny *Lineup subject to change", "Kai Bandz Ny Ny. Lineup subject to change."],
      ["Rock En Espanol Night Fri November 6, 9 PM 21+ A night of", "Rock En Espanol Night. Fri, November 6, 9 PM. 21+. A night of"],
      // A restored listing can carry a clipped warning after complete ticket details.
      [/\. DO NOT…$/g, "."],
      [
        "You may be photographed, videotaped and/or recorded. Please be advised this performance will be recorded and therefore will " +
          "start promptly at the advertised time.",
        "The performance will be recorded, so it will start promptly at the advertised time. You may appear in photos, videos, or " +
          "other recordings.",
      ],
      [
        /Ladies, leave your man at home! Earlybirds Club is a dance party designed for women and gender-expansive folks\. It starts at (\d{1,2}(?::\d{2})? [AP]M) and ends at (\d{1,2}(?::\d{2})? [AP]M) because we have shit to do in the morning!/g,
        "Earlybirds Club is a dance party for women and gender-expansive people. It runs from $1 to $2, leaving time for an early " +
          "start the next day.",
      ],
      [
        "Urgent: A ticket delivery hold is in effect for this event. Please bring a valid ID to the box office on the night of the " +
          "event to collect your tickets.",
        "Ticket delivery is on hold. To pick up your tickets, bring a valid ID to the box office on the night of the show.",
      ],
      [
        /^You must be (\d+) or older and show valid ID that proves your age to get in\./g,
        "You must be $1 or older to enter. Show valid ID as proof of age.",
      ],
      [
        "Flex Schedule: Some games are subject to flexible scheduling, so their dates and times may change.",
        "Some games have flexible schedules. Their dates and times may change.",
      ],
      [
        "The Emo Night Tour is coming to San Jose on December 31st!",
        "The Emo Night Tour comes to San Jose on December 31.",
      ],
    ],
    blurb: [
      [
        "See Nasser Al-Rayess perform at San Jose Improv, in a show that is recorded and starts promptly at the advertised time.",
        "Nasser Al-Rayess performs at San Jose Improv. The show will be recorded and will start promptly at the advertised time.",
      ],
      [
        "Hear two tribute bands, Juicebox paying tribute to The Strokes and Public Pervert paying tribute to Interpol, at The Ritz.",
        "Hear Juicebox cover The Strokes and Public Pervert cover Interpol at The Ritz.",
      ],
      [
        "Dance to a 2000s throwback party at The Ritz, an 18-and-over night with valid ID required at the door.",
        "Dance to music from the 2000s at The Ritz. Guests must be 18 or older and show valid ID at the door.",
      ],
      [
        /^Dance to a Daft Punk-themed night, open to guests (\d+) and over with valid ID required at the door\.$/g,
        "Dance at this Daft Punk-themed event. Guests must be $1 or older and show valid ID at the door.",
      ],
      [
        "Watch the 49ers play in an NFC Championship playoff game, with a full refund if the game is not held at this stadium.",
        "The 49ers could host the NFC Championship Game at Levi's Stadium. Ticket buyers receive a full refund if the game isn't played there.",
      ],
      [
        "See Korean rock band ONEWE perform live on their U.S. leg of the 'O! NEW E! Volution VI' world tour.",
        "See Korean rock band ONEWE on the U.S. leg of its 'O! New E!volution VI' world tour.",
      ],
      [
        "See Korean rock band ONEWE play live on their U.S. tour stop for the 'O! NEW E! Volution VI' tour.",
        "See Korean rock band ONEWE on its 'O! New E!volution VI' U.S. tour.",
      ],
      [
        "Catch comedian Eric Schwartz perform a stand-up show at San Jose Improv.",
        "See comedian Eric Schwartz perform stand-up at San Jose Improv.",
      ],
      [
        "Catch Julian Gonzalez's stand-up set at San Jose Improv's evening show.",
        "Catch Julian Gonzalez's evening stand-up set at San Jose Improv.",
      ],
      [
        "Watch the touring musical comedy Mrs. Doubtfire at the San Jose Center for the Performing Arts, a story about what " +
        "people do to stay together.",
        "See Mrs. Doubtfire, a touring musical comedy about what people do to stay together, at the San Jose Center for the " +
        "Performing Arts.",
      ],
      [
        "See Jiaoying Summers perform at San Jose Improv in an arts listing with a show on each date of this run.",
        "Jiaoying Summers performs at San Jose Improv on each date of her run.",
      ],
      [
        "Watch Jiaoying Summers take the stage at San Jose Improv, one of two dates she is booked at the venue.",
        "See Jiaoying Summers at San Jose Improv during her two-day run.",
      ],
      [
        "Go see Jiaoying Summers at San Jose Improv, where she appears on both dates of this two-day run.",
        "See Jiaoying Summers at San Jose Improv during her two-day run.",
      ],
      [
        "Catch the San Jose Improv open mic on a Wednesday evening; it usually runs the second Wednesday, so check the website first.",
        "Catch the San Jose Improv open mic, usually held on the second Wednesday evening of the month. Check the venue's website to confirm the date.",
      ],
      [
        "See the San Jose Sharks face the Chicago Blackhawks in NHL hockey at SAP Center.",
        "See the San Jose Sharks face the Chicago Blackhawks in an NHL game at SAP Center.",
      ],
      [
        /^Watch the Sharks (?:face|take on) the (Canadiens|Blue Jackets) in an NHL game, with puck drop at (\d{1,2}(?::\d{2})? PM) on a ([A-Z][a-z]+day) night\.$/g,
        "The Sharks face the $1 in an NHL game on $3 at $2.",
      ],
      [
        "See Lili Michelle perform at San Jose Improv on a Thursday night, with the show starting at 8:00.",
        "Lili Michelle performs at San Jose Improv on Thursday at 8:00 PM.",
      ],
      [
        "Watch the San Jose Barracuda play the Henderson Silver Knights at Tech CU Arena on a Friday night, starting at 7:00.",
        "The San Jose Barracuda play the Henderson Silver Knights at Tech CU Arena on Friday at 7:00 PM.",
      ],
      [
        "See Jiaoying Summers perform at San Jose Improv on Friday evening, part of the venue's arts lineup.",
        "See Jiaoying Summers perform at San Jose Improv on Friday evening.",
      ],
      ["Watch Shawn Chidiac perform stand-up comedy on his tour at the improv.", "Watch Shawn Chidiac perform stand-up on tour at the San Jose Improv."],
      [
        "See Uncle Lazer perform at San Jose Improv, a live comedy club show on a Sunday evening.",
        "See Uncle Lazer's live comedy show at San Jose Improv on Sunday evening.",
      ],
      ["Greedo, Kamaiyah and more, lineup subject to", "Greedo, Kamaiyah and more; lineup subject to"],
      ["Catch the Sharks host", "Watch the Sharks host"],
      ["Catch Demetri Martin's standup comedy set at", "Catch Demetri Martin's stand-up comedy set at"],
      ["Catch Suicide Silence, Emmure,", "Watch Suicide Silence, Emmure,"],
      ["Hear classic Rock En Espanol artists' music and visuals at The Ritz, 21 and up.", "Enjoy music and visuals from classic Rock En Espanol artists at The Ritz, for ages 21 and up."],
      [
        "Dance to 2000s hits at The Ritz in this 18-and-over party night.",
        "Dance to 2000s hits during an 18-and-up party at The Ritz.",
      ],
      [
        "Dance to goth, industrial, darkwave, and cybergoth sounds at this 21-and-over night at The Ritz.",
        "Dance to goth, industrial, darkwave, and cybergoth during a 21-and-up night at The Ritz.",
      ],
      [
        "Dance at Kawaii Rave at The Ritz, a 21-and-over night where ticket holders must show valid ID at the door.",
        "Dance at The Ritz's Kawaii Rave, a 21-and-up event that requires valid ID at the door.",
      ],
      ["when The Emo Night Tour stops through on Thursday night.", "when The Emo Night Tour comes to town Thursday night."],
      [
        "See Hermanos de Leche perform on the San Jose Improv stage, in a show presented in Spanish.",
        "See Hermanos de Leche perform in Spanish at San Jose Improv.",
      ],
      [
        /^Catch House of Funk on Friday night at a (\d+)-and-over show; bring valid ID, since entry requires proof of age\.$/g,
        "Catch House of Funk on Friday night. Guests must be $1 or older and show valid ID at the door.",
      ],
      [
        /^Dance at a (\d+)-and-over night built around video game culture; bring valid ID, since guests who can't show it won't be admitted\.$/g,
        "Dance at a rave inspired by video games. Guests must be $1 or older and show valid ID at the door.",
      ],
      [
        "Watch Taylor Tomlinson try out new comedy ideas at San Jose Improv, and bring valid ID if you have a ticket hold.",
        "Taylor Tomlinson tries out new material at San Jose Improv. Bring a valid ID to pick up tickets on hold.",
      ],
      [
        "Dance to 2000s hip hop and R&B at The Ritz in an 18-and-over party with valid ID required.",
        "Dance to 2000s hip-hop and R&B at The Ritz. Guests must be 18 or older and show valid ID.",
      ],
      [
        "Dance at the Dumb Nathan Fielder Rave, an 18-and-over night at The Ritz where valid ID is required for entry.",
        "The Ritz hosts the Dumb Nathan Fielder Rave. Guests must be 18 or older and show valid ID.",
      ],
      [
        "Catch a Wednesday night stand-up set from comedian Hannibal Thompson on the San Jose Improv stage.",
        "Hannibal Thompson performs stand-up at San Jose Improv on Wednesday night.",
      ],
    ],
  },
  "Mountain Winery": {
    title: [
      [/^(Puppies & Pinot: Santa Paws Edition) with (\d{1,2})am-(\d{1,2})pm$/g, "$1 ($2 AM-$3 PM)"],
    ],
    blurb: [
      [
        "Join the Santa Paws Edition of Puppies & Pinot at The Mountain Winery, a Saturday daytime event running 11am to 3pm.",
        "Join the Santa Paws Edition of Puppies & Pinot at The Mountain Winery on Saturday from 11 a.m. to 3 p.m.",
      ],
    ],
  },
  "G League": {
    description: [
      [
        /^Santa Cruz Warriors home game vs\. (?!Opponent\b|[Tt]he\b)([\p{L}\d][\p{L}\d .’'-]*) at Kaiser Permanente Arena\.$/gu,
        "The Santa Cruz Warriors host the $1 at Kaiser Permanente Arena.",
      ],
    ],
    blurb: [
      ["at Kaiser Permanente Arena starting at 7pm.", "at Kaiser Permanente Arena starting at 7 p.m."],
    ],
  },
  "South Bay Signal": {
    description: [
      [
        /^Weekly open-air farmers market featuring local produce, artisan goods, and prepared foods\./g,
        "This weekly open-air farmers market features local produce, artisan goods, and prepared foods.",
      ],
      ["This date only, the market runs at ", "On this date only, the market is at "],
    ],
    blurb: [
      [
        "Browse local produce, artisan goods, and prepared foods at an open-air Sunday morning market, then eat something while you walk the stalls.",
        "Browse stalls selling local produce, artisan goods, and prepared foods at this open-air Sunday morning market. Pick up something to eat as you go.",
      ],
      [
        "Shop Sunday morning stalls for local produce, artisan goods, and prepared foods at this weekly open-air farmers market.",
        "Shop for local produce, artisan goods, and prepared foods at this weekly open-air Sunday morning farmers market.",
      ],
      [
        "Walk the open-air stalls for local produce, artisan goods, and prepared foods at this weekly Sunday morning market.",
        "Browse open-air stalls for local produce, artisan goods, and prepared foods at this weekly Sunday morning market.",
      ],
      [
        "Stock up on local produce and artisan goods, and grab a prepared bite, at the weekly Sunday morning open-air market.",
        "Shop for local produce and artisan goods and grab something to eat at this weekly open-air Sunday morning market.",
      ],
      [
        "Pick up local produce and artisan goods, and eat from the prepared food vendors, at this weekly Sunday morning market.",
        "Shop for local produce and artisan goods and get a bite to eat at this weekly Sunday morning market.",
      ],
      [
        "Stroll the open-air Sunday morning market for local produce, artisan goods, and prepared foods from weekly vendors.",
        "Stroll through this weekly open-air Sunday morning market and browse stalls offering local produce, artisan goods, and prepared foods.",
      ],
      [
        "Shop weekly stalls of local produce, artisan goods, and prepared foods at this open-air Sunday morning farmers market.",
        "Find local produce, artisan goods, and prepared foods at this weekly open-air market on Sunday mornings.",
      ],
    ],
  },
  "Environmental Volunteers": {
    description: [
      [
        "Join the EV in a fun (Free!) and interactive learning experience which will teach you about what King Tides are and why they are exciting!",
        "Learn what king tides are and why they're exciting in a free, interactive program with Environmental Volunteers.",
      ],
      [
        "Join the EV for a fun exploration of local open space, led by our environmental educators. Intended for all ages 6 and up.",
        "Explore local open space with Environmental Volunteers educators. For ages 6 and up.",
      ],
      [
        "Join expert EV docents for an exploration of the science and nature of the Palo Alto Baylands.",
        "Explore the science and nature of the Palo Alto Baylands with expert docents from Environmental Volunteers.",
      ],
    ],
    blurb: [
      [
        "Learn what King Tides are and why they matter on a free, interactive Environmental Volunteers program at the Baylands EcoCenter.",
        "Learn what king tides are and why they matter in a free, interactive program with Environmental Volunteers at the Baylands EcoCenter.",
      ],
      [
        "Walk the Palo Alto Baylands with expert EV docents and learn the science and nature of the preserve, for ages 6 and up.",
        "Explore the science and nature of the Palo Alto Baylands on a walk with expert Environmental Volunteers docents. For ages 6 and up.",
      ],
    ],
  },
  "Stanford Events": {
    title: [
      [
        /^The Alliance for Civics in the Academy discussing (Unsettled Foundations: Greek and Roman Classics in Civic Life)$/g,
        'The Alliance for Civics in the Academy Discusses "$1"',
      ],
      [/^Abc Coffee Convo(?=:|$)/g, "ABC Coffee Convo"],
      ["A View from the Wto with ", "A View from the WTO with "],
      [
        "Ensemble Oh?: Here I Love You",
        "Ensemble OH?: Here I Love You",
      ],
      [/^Gsis Seminar (?=\d)/g, "GSIS Seminar "],
      ["DAAAS x Ccsre Autumn Gathering", "DAAAS x CCSRE Autumn Gathering"],
      [/^Jana Hunter- (?=The Child of Freedom:)/g, "Jana Hunter — "],
      [/^E-Iper Autumn Ms Capstone Symposium$/gi, "E-IPER Autumn MS Capstone Symposium"],
      [
        "Trigger to Target: Ebv and Immune Reset in Autoimmune Disease",
        "Trigger to Target: EBV and Immune Reset in Autoimmune Disease",
      ],
      ['CMEMS: Katerina Levinson presents, "', 'CMEMS: Katerina Levinson presents "'],
      [
        /^The Hoover Institution Center for Revitalizing American Institutions discussing Higher Education, Research Investment, [Aa]nd [Tt]he Public Interest$/g,
        "Higher Education, Research Investment, and the Public Interest",
      ],
      ["Raising the bar on Admet prediction", "Raising the bar on ADMET prediction"],
      [/^CPMH Seminar Series(?= ['"])/g, "CPMH Seminar Series:"],
      ['Biology Seminar Series - Peter Walter, PhD "', 'Biology Seminar Series: Peter Walter, PhD — "'],
      [/^HAI Seminar the AI 100$/gi, "HAI Seminar: The AI 100"],
      ['Gregor Steinbrügge- "Coupled Thermal-Orbital Evolution of the Galilean Satellites"', 'Gregor Steinbrügge: "Coupled Thermal-Orbital Evolution of the Galilean Satellites"'],
      ['CMEMS: Esther von Stosch presents, "', 'CMEMS: Esther von Stosch presents "'],
      // The calendar heading is clipped. Its event details confirm both speakers.
      [
        'Microbiology & Immunology Wednesday Seminar: Saria A. McKeithen–Mead "Capturing evolution via gene transfer ' +
          'in the gut microbiome." and Víctor R. Vázquez Marrero "Investigating how Salmonella imports and degrades dietary fiber sugar',
        "Microbiology & Immunology Wednesday Seminar: Saria A. McKeithen–Mead and Víctor R. Vázquez Marrero",
      ],
      // The event's organizer spells the research center's acronym CCRMA.
      // https://events.stanford.edu/event/ccrma-composition-for-east-asian-instruments
      [/^Ccrma Presents:/g, "CCRMA Presents:"],
      ["Silicon Valley Ip Forum", "Silicon Valley IP Forum"],
      ["Medical Humanites:", "Medical Humanities:"],
      [
        "Soft Materials for Hard Sustainability Challenges: Water production, Data center Sustainability, and High-Temperature Heat",
        "Soft Materials for Hard Sustainability Challenges: Water Production, Data Center Sustainability, and High-Temperature Heat",
      ],
      [/\bEn-Roads\b/gi, "En-ROADS"],
      ["Fossil Fuel Phase Out Scenarios", "Fossil Fuel Phase-Out Scenarios"],
      [/^Ent Experts Up Close:/g, "ENT Experts Up Close:"],
      [/\bPfas\b/g, "PFAS"],
      ['MD "Ion channels and transporters regulating lymphocyte function "', 'MD: "Ion channels and transporters regulating lymphocyte function"'],
      [/^(University Public Worship: .+\))\.$/g, "$1"],
      ["Applied Physics/Physics Colloquium", "Applied Physics / Physics Colloquium"],
      ['CMEMS: Alice Brooke presents, "A Pearl of Great Price"', 'CMEMS: Alice Brooke presents "A Pearl of Great Price"'],
      ['" Wormholes and the Conformal Bootstrap"', '"Wormholes and the Conformal Bootstrap"'],
      ['" Cortical inhibitory circuits regulating brain states and sleep"', '"Cortical inhibitory circuits regulating brain states and sleep"'],
      [/^Mips Seminar\b/g, "MIPS Seminar"],
      ["Philip Deutch, Ngp Energy Technology Partners", "Philip Deutch, NGP Energy Technology Partners"],
      ["Combining Gwas, Genetic Perturbations", "Combining GWAS, Genetic Perturbations"],
      ['to Study Human Biology."', 'to Study Human Biology"'],
      ['as Regulators of Biological Function "', 'as Regulators of Biological Function"'],
      // https://museum.stanford.edu/about/press-releases/jane
      ["Gallery Conversations | Jane!", "Gallery Conversations | JANE!"],
      ["Jane! An intimate exploration of Gilded Age excess", "JANE! An intimate exploration of Gilded Age excess"],
      // https://library.stanford.edu/news/its-all-details
      ["Electric Contrasts: the Art of the Detail", "Electric Contrasts: The Art of the Detail"],
      [/^Annual Sing\/Play Along Messiah$/g, "Annual Sing-Along / Play-Along Messiah"],
      [/^L\.A\.S\.E\.R\.: A conversation about poet Fernando Pessoa$/g, "L.A.S.E.R.: A Conversation About Poet Fernando Pessoa"],
      [
        /^Mental Health Technology \+ Innovation Hubinar: Q&A with Psychiatry Grand Rounds speaker, Kimberly Van Orden, PhD$/g,
        "Mental Health Technology + Innovation Hubinar: Q&A with Psychiatry Grand Rounds Speaker Kimberly Van Orden, PhD",
      ],
    ],
    venue: [
      ["Nvidia Auditorium", "NVIDIA Auditorium"],
    ],
    attendanceNote: [
      ["This event is free, open to everyone, and by registration only.", "This free event is open to everyone. Registration is required."],
      [
        CANTOR_HOURS,
        "The museum is open from $1 to $2 on Mondays and Fridays, $3 to $4 on Thursdays, and $5 to $6 on weekends. It's closed on Tuesdays and Wednesdays.",
      ],
      [
        "We welcome volunteers 10 years old and older. Those between 10 and 14 years old are required to have a guardian actively volunteering alongside them for the duration of the volunteer session.",
        "Volunteers must be at least 10 years old. A guardian must volunteer alongside each participant aged 10 to 14 for the full session.",
      ],
    ],
    description: [
      [
        "Explore the World of Maps at the David Rumsey Map Center Join us for a guided tour of the David Rumsey Map Center at Stanford Libraries.",
        "Explore the world of maps on a guided tour of the David Rumsey Map Center at Stanford Libraries.",
      ],
      [
        "Ecumenical Christian Service with Rev. Jim Black, Chaplain Affiliate, Preaching.",
        "Rev. Jim Black, a chaplain affiliate, will preach at this ecumenical Christian service.",
      ],
      [
        /^Come meet our brilliant Student Makers from the Product Realization Lab who will present their Amazing Autumn quarter projects!$/g,
        "Meet student makers from the Product Realization Lab as they present their autumn quarter projects.",
      ],
      [
        "works for the Highland Bagpipe by Stanford Graduate composers",
        "works for the Highland bagpipe by Stanford graduate composers",
      ],
      [
        "a free, friendly and engaging performance for families with children and young adults on the Autism spectrum",
        "a free, friendly, and engaging performance for families with children and young adults on the autism spectrum",
      ],
      [
        /The Stanford Flute Ensemble, under the direction of Karen Van Dyke, performs their (\d{4}) Fall concert program\./g,
        "The Stanford Flute Ensemble, directed by Karen Van Dyke, performs its fall $1 concert program.",
      ],
      [/\bAmission Information:?\s+Free admission\.?$/g, "Free admission."],
      [
        "Ensemble OH? Presents an evening concert",
        "Ensemble OH? presents an evening concert",
      ],
      [
        "Maurice Ravel, George Gershwin, Phillip Glass",
        "Maurice Ravel, George Gershwin, Philip Glass",
      ],
      [
        /Please join us in celebrating Ta ?Sheena Thompson as she commissions as a Second Lieutenant in the United States Army, entering Active Duty as a Medical Service Corps Officer\./g,
        "Celebrate TaSheena Thompson's commissioning as a second lieutenant in the U.S. Army. She will enter active duty as a Medical Service Corps officer.",
      ],
      [
        "Doors at 6 PM. Performances start at 6:30 PM.",
        "Doors open at 6 PM. Performances start at 6:30 PM.",
      ],
      [
        "Students of MUS184A will present works from the Italian baroque.",
        "Students in Music 184A will perform works from the Italian Baroque.",
      ],
      [
        /from (\d{1,2}(?::\d{2})? [AP]M) ?[-–] ?(\d{1,2}(?::\d{2})? [AP]M) in the Ccsre Conference Room/gi,
        "from $1 to $2 in the CCSRE Conference Room",
      ],
      ["Ccsre Conference Room", "CCSRE Conference Room"],
      [
        "With Guest Speaker: Dr. Lilach Nethanel, Senior Lecturer, Department for Hebrew Literature and the Literature of Jewish Languages Bar-Ilan University",
        "Guest speaker Dr. Lilach Nethanel is a senior lecturer in Bar-Ilan University's Department for Hebrew Literature and the Literature of Jewish Languages.",
      ],
      ["Lunch will be served — RSVP Requested.", "Lunch will be served. Please RSVP."],
      [" due to power outage!", " due to a power outage."],
      [
        "Please join us for E-Iper's Autumn Joint & Dual Ms Capstone Symposium, where our graduating MS students will present their capstone projects.",
        "Graduating MS students in E-IPER's joint and dual degree programs will present their capstone projects.",
      ],
      [
        "Enjoy lunchtime organ music in the glowing acoustic of Memorial Church. University Organist Robert Huw Morgan will perform brief recitals, followed by light refreshments in the Round Room!",
        "University Organist Robert Huw Morgan performs short lunchtime organ recitals at Memorial Church. Light refreshments follow in the Round Room.",
      ],
      [
        "Session Description The second Trump administration",
        "The second Trump administration",
      ],
      // Stanford's event details confirm the end of this clipped preview.
      // https://events.stanford.edu/event/planetary-science-and-exploration-seminar-jacob-kegerreis-the-destructive-formation-of-moons-and-rings
      [
        /^How did our massive moon, Mars's tiny moons, and Saturn's icy rings form\? In spite of the dramatically different planetary environments, the leading \(though much debated!\)$/g,
        "How did Earth's Moon, Mars's tiny moons, and Saturn's icy rings form? Leading theories for all three involve major collisions, though those theories are still debated.",
      ],
      [
        "Overview Pediatric primary care providers",
        "Pediatric primary care providers",
      ],
      [
        "Looking to take a break before finals week? Or want to work on your embroidery skills?",
        "Take a break before finals week and practice your embroidery skills.",
      ],
      [
        "Warm wishes and warm drinks December's social hour is a holiday special. Join us for a drop-in card-making event to share winter warmth with older adults.",
        "December's social hour is a holiday special with warm drinks. Drop in to make cards for older adults.",
      ],
      [
        "After the Thanksgiving Break, we will resume on Tuesday, December 1, with 2014's California Water Crisis, an educational game by Alfred Twu about California water politics.",
        "Game Nights resume on Tuesday, December 1, after Thanksgiving break. Play California Water Crisis (2014), Alfred Twu's educational game about California water politics.",
      ],
      [
        /^This month, Dr\. Pat Walters is joining us to talk about the Open ?ADMET initiative\./g,
        "Dr. Pat Walters will discuss the OpenADMET initiative.",
      ],
      [
        /^What is Co ?Co\? Consent is present in all relationships, interactions, and situations\./gi,
        "The workshop explores how consent applies in all relationships, interactions, and situations.",
      ],
      ["Abstract Future society needs a sustainable energy supply", "Future society needs a sustainable energy supply"],
      [
        /Grab a donut and meet the folks from the Office for Military-Affiliated Communities\s*[-–—]\s*no agendas, just conversation\./g,
        "Grab a donut and chat with the team from the Office for Military-Affiliated Communities. There's no agenda.",
      ],
      [
        "Come to The O'Donohue Family Stanford Educational Farm to build your own seasonal, organic, flower bouquet using flowers grown on the campus farm. Follow provided directions to make your bouquet.",
        "Make a bouquet from seasonal, organic flowers grown at the O'Donohue Family Stanford Educational Farm. Instructions are provided.",
      ],
      [
        "The labyrinth is an ancient pattern found in many cultures around the world. Labyrinth designs were found on poetry, tables, and tiles that date back as far as 5000 years.",
        "The labyrinth is an ancient pattern found in many cultures. Some designs date back as far as 5,000 years.",
      ],
      ["Queralt Solé i Barjau is Associate Professor", "Queralt Solé i Barjau is an associate professor"],
      ["Join Iajs for Bones, Borders, and Black Mirrors", "Join IAJS for Bones, Borders, and Black Mirrors"],
      ["Cinematic Language in Horror Manga a discussion with", "Cinematic Language in Horror Manga, a discussion with"],
      ["with the Omac & Stanford ROTC Association", "with OMAC and the Stanford ROTC Association"],
      ["For more info follow @Stanford Bicycle Project", "For more information, follow @StanfordBicycleProject on Instagram."],
      [
        /^Microbiology & Immunology Wednesday Seminar: Huang & Monack Labs - Saria A\. McKeithen–Mead "Capturing evolution via gene transfer in the gut microbiome\." and Víctor R\.$/g,
        "The Huang and Monack labs present two talks. Saria A. McKeithen–Mead discusses gene transfer in the gut microbiome, and Víctor R. Vázquez Marrero discusses how Salmonella uses dietary fiber sugars.",
      ],
      // The source has an Overview heading above its time range; HTML
      // flattening glues them together. Retain every clock and timezone.
      [/^Overview(?=\d{1,2}:\d{2} [AP]M\b)/g, "Overview: "],
      ["(EST) With suicide rates", "(EST). With suicide rates"],
      [
        "Graduate students of the Mechanical Engineering department will showcase team projects made for the ME218a class, Smart Product Design Fundamentals.",
        "Graduate students in the Department of Mechanical Engineering will present team projects from ME218a, Smart Product Design Fundamentals.",
      ],
      ["Silicon Valley Ip Forum", "Silicon Valley IP Forum"],
      ['as "dark", especially because its intellectual production appears low.', 'as "dark," especially because its intellectual output appears limited.'],
      ["Please join German Studies Lecture Series for", "Please join the German Studies Lecture Series for"],
      ["Middle East/Swana region", "Middle East/SWANA region"],
      ["The Stanford Symphony Orchestra, conducted by Paul Phillips, presents their ", "The Stanford Symphony Orchestra, conducted by Paul Phillips, presents its "],
      ["We are excited to playing for you again.", "We are excited to play for you again."],
      ["Sims is a monthly online research seminar", "SIMS is a monthly online research seminar"],
      [
        "SIMS is a monthly online research seminar organized by the Immigration Policy Lab focused on scientific studies of international migration.",
        "The Immigration Policy Lab organizes SIMS, a monthly online seminar on scientific research into international migration.",
      ],
      ["data infrastructure that allow jobseekers", "data infrastructure that allows jobseekers"],
      ["Jessie Wong, PhD Clinical Associate Professor, Department of Pediatrics, Stanford University \"", "Jessie Wong, PhD, Clinical Associate Professor, Department of Pediatrics, Stanford University. \""],
      ["NO Late Seating Written By", "No late seating. Written by"],
      ["Directed by Guest Artist", "Directed by guest artist"],
      ["Jeffrey Lo A Stage Manager", "Jeffrey Lo. A Stage Manager"],
      [/\bRSVP Link: (https?:\/\/\S*[^\s.!?]) (?=How do the tools used to create letterforms\b)/gi, "RSVP link: $1. "],
      [/\bAdmission Information Free admission(?:\.+(?=\s|$)|$)/g, "Admission is free."],
      ["(DAAAS) in collaboration with the Center for South Asia (CSA) cordially invite the Stanford Community for", "(DAAAS), in collaboration with the Center for South Asia (CSA), cordially invites the Stanford community to"],
      ["Distinguished Lecture Featuring - ", "Distinguished Lecture featuring "],
      ["semantic search has arrived to international government data.", "semantic search is now available for international government data."],
      ["CEO of Nia Tero Reception following program", "CEO of Nia Tero. Reception following the program"],
      ["and ''protect'' childhood in Senegal", 'and "protect" childhood in Senegal'],
      [/\bEn-Roads\b/gi, "En-ROADS"],
      ["film and dialogue with Kahlil Joseph Please join us", "film and dialogue with Kahlil Joseph. Please join us"],
      [/^Overview This one-hour CME activity\b/g, "Overview: This one-hour CME activity"],
      [/^Overview This lecture will provide\b/g, "Overview: This lecture will provide"],
      // The Anderson Collection source spells Asian American Art Initiative AAAI.
      [/\bAaai\b/g, "AAAI"],
      ["Abstract Per- and polyfluoroalkyl substances", "Abstract: Per- and polyfluoroalkyl substances"],
      ["advancements in AI for biology, and relevant security", "advancements in AI for biology and relevant security"],
      [/(\bto launch a new book, "[^"]+)"\./g, '$1."'],
      ["If you've registered your bike you can", "If you've registered your bike, you can"],
      ["Rosenkranz Aging Symposium We invite", "Rosenkranz Aging Symposium. We invite"],
      ["anti immigrant rhetoric", "anti-immigrant rhetoric"],
      ["No Ideas But in Things Filmed and Directed by", "No Ideas But in Things. Filmed and directed by"],
      ["Dear Community, Please join DAAAS Movie Nights", "Dear community, please join DAAAS Movie Nights"],
      ["the screening of THE Eyes Of Ghana.", "the screening of The Eyes of Ghana."],
      ["to celebrate the Fall harvest", "to celebrate the fall harvest"],
      ["music, activties and light bites", "music, activities and light bites"],
      ["and outdoor Rodin Sculptures!", "and outdoor Rodin sculptures!"],
      [
        /Join us for casual in-gallery conversations in our special exhibition, (?:JANE|Jane)!, facilitated by our Museum Engagement Guides\./g,
        'Museum Engagement Guides lead casual conversations in the "JANE!" exhibition.',
      ],
      ['"Jane!" exhibition', '"JANE!" exhibition'],
      ["Curator of European Art, Patrick R. Crowley,", "Curator of European Art Patrick R. Crowley,"],
      ["Jane! celebrates the aesthetic and affective excesses of Jane Stanford", "JANE! celebrates the aesthetic and affective excesses of Jane Stanford"],
      [
        "The East Asia Library at Stanford University will host a print exhibition by Kim Bong-Jun, a leading figure in Korean Minjung (People's) Art, from ",
        "The East Asia Library at Stanford University will exhibit prints by Kim Bong-Jun, a leading figure in the Korean Minjung (people's) art movement, from ",
      ],
      ["and early 20th century changed the history", "and early 20th centuries changed the history"],
      ["Abstract Lithium-bearing brines", "Abstract: Lithium-bearing brines"],
      ["Phil Deutch is one the most experienced energy technology investors", "Phil Deutch is one of the most experienced energy technology investors"],
      ["energy technology investors in the United States having begun", "energy technology investors in the United States, having begun"],
      ["invited Alumna Dr. Daniela Ladner to present their annual Alumni Lecture.", "invited alumna Dr. Daniela Ladner to present its annual Alumni Lecture."],
      ["Day of the Dead Celebrations | Intimate Conversation w/ Rubí Tsanda Huerta.", ""],
      ["Biology Seminar Series", ""],
      [/^Event is in Persian\.$/g, "The talk is in Persian."],
      [
        "In 2026 the David Rumsey Map Center celebrates its tenth year—a moment to reflect on how the Center has added value to scholarship on campus and around the world.",
        "In 2026, the David Rumsey Map Center marks its tenth year by looking back at how it has supported scholarship on campus and around the world.",
      ],
      [
        "Join us for a special reading concert featuring new works by Stanford Undergraduate Composers performed by " +
          "talented guest artists.",
        "Guest artists perform new works by Stanford undergraduate composers at this reading concert.",
      ],
      [
        "Rev. Jim Black, a chaplain affiliate, will preach at this ecumenical Christian service. Rev. Jim Black serves as an advisor " +
          "to the Fellowship of Christian Athletes in Action at Stanford.",
        "The Rev. Jim Black, a chaplain affiliate, will preach at this ecumenical Christian service. He advises the Fellowship of " +
          "Christian Athletes in Action at Stanford.",
      ],
      [
        "Electric Contrasts: The Art of the Detail brings together photobooks and magazines to show how the revolution of photography " +
          "in the late 19th and early 20th centuries changed the history of art.",
        "\"Electric Contrasts: The Art of the Detail\" uses photobooks and magazines to show how photography reshaped art history in the " +
          "late 19th and early 20th centuries.",
      ],
      [
        "In surfacing, Patty Chang engages the ocean as a physical, geopolitical, and symbolic space, inviting you to consider the " +
          "work of collection and recollection.",
        "In \"surfacing,\" Patty Chang explores the ocean as a physical, geopolitical, and symbolic space. She invites viewers to " +
          "reflect on what it means to collect and to remember.",
      ],
      [
        "Free online drop-in help with Drupal, Stanford Sites, and other website questions.",
        "Drop in online for free help with Drupal or Stanford Sites. You can also ask other website questions.",
      ],
    ],
    blurb: [
      [
        "Join a Museum Engagement Guide for casual conversation inside the JANE! exhibition at Cantor Arts Center.",
        'Join a Museum Engagement Guide for a casual conversation in the "JANE!" exhibition at Cantor Arts Center.',
      ],
      [
        "Join an open gaming night on the Stanford campus on Tuesday evening.",
        "Join other players for open gaming at Stanford on Tuesday evening.",
      ],
      [
        "Join online for a talk from the Alliance for Civics in the Academy on Greek and Roman classics and their place in civic life.",
        "In this online talk, the Alliance for Civics in the Academy explores the role of Greek and Roman classics in civic life.",
      ],
      [
        "Hear a talk on China's strained local government finances and ideas for rebuilding their fiscal foundation, held at midday at Stanford.",
        "This midday talk at Stanford looks at ways to rebuild the fiscal foundation of China's financially strained local governments.",
      ],
      [
        "Hear Suliana Manley discuss how mitochondria are compartmentalized and connected, in this Biology Seminar Series talk at Stanford.",
        "At this Stanford Biology Seminar Series talk, Suliana Manley discusses how mitochondria are compartmentalized and connected.",
      ],
      [/\bon the Autism spectrum\b/g, "on the autism spectrum"],
      [
        "Hear Ensemble Oh? play selections by Ravel,",
        "Hear Ensemble OH? play selections by Ravel,",
      ],
      [
        "Hear musicians and sound artists, including Xina Xurner with Tzotzona and Christopher Richmond, at Cantor Arts Center, with doors at 6 and performances at 6:30.",
        "Hear Xina Xurner with Tzotzona and Christopher Richmond at Cantor Arts Center. Doors open at 6 PM and performances start at 6:30 PM.",
      ],
      [
        "Hear students from Music 184A perform works from the Italian baroque in a Thursday evening recital at Toyon Hall.",
        "Hear Music 184A students perform Italian Baroque music at Toyon Hall on Thursday evening.",
      ],
      [
        "Gather with colleagues in the Ccsre Conference Room for the DAAAS x Ccsre Autumn Gathering marking the end of fall quarter.",
        "Celebrate the end of fall quarter at the DAAAS x CCSRE Autumn Gathering in the CCSRE Conference Room.",
      ],
      [
        "Hear Jana Hunter's talk on who controls time in Habsburg Bohemia and how it shaped nation, empire and sovereignty.",
        "Hear Jana Hunter discuss who controlled time in Habsburg Bohemia and how that authority shaped nation, empire, and sovereignty.",
      ],
      [
        "Hear Maisha Winn discuss Independent Black Institutions and the literary imagination in conversation with Ph.D. student Kindred Obas.",
        "Hear Maisha Winn discuss independent Black institutions and the literary imagination with Ph.D. student Kindred Obas.",
      ],
      [
        "Hear the Stanford Percussion Ensemble play contemporary percussion works under director Marty Thenell, with free admission at Dinkelspiel Auditorium.",
        "Marty Thenell directs the Stanford Percussion Ensemble in a program of contemporary percussion works at Dinkelspiel Auditorium. Admission is free.",
      ],
      [
        "Hear Boryann Liaw present how AI-guided approaches grounded in fundamental science can help build sustainable energy systems, at this Earth sciences seminar.",
        "At this Earth sciences seminar, Boryann Liaw explains how AI-guided approaches grounded in fundamental science can help build sustainable energy systems.",
      ],
      [
        "open a new era of scientific breakthroughs, in a talk at Gates.",
        "open a new era of scientific breakthroughs in a talk at the Gates Computer Science Building.",
      ],
      [
        "Grab a donut and chat with the Office for Military-Affiliated Communities team in a relaxed Friday morning gathering with no agenda.",
        "Chat with the Office for Military-Affiliated Communities team over a donut at this casual Friday morning gathering. There's no agenda.",
      ],
      [/\bEn-Roads\b/gi, "En-ROADS"],
      [
        "Walk the labyrinth at Memorial Church, a pattern found in many cultures around the world, on Wednesday morning.",
        "Walk the labyrinth at Stanford Memorial Church on Wednesday.",
      ],
      [/\bAaai\b/g, "AAAI"],
      ["Tnt Traysikel", "TNT Traysikel"],
      ["that regulate brain states and sleep, at the Dement Seminar Series.", "that regulate brain states and sleep at the Dement Seminar Series."],
      ["and early 20th century changed art history.", "and early 20th centuries changed art history."],
      ["live music, activities, and light bites, all welcome.", "live music, activities, and light bites. All are welcome."],
      ["music, activities, and light bites, all welcome.", "music, activities, and light bites. All are welcome."],
      [
        "Join online for a monthly research seminar from the Immigration Policy Lab, where scholars present scientific studies of international migration.",
        "Join the Immigration Policy Lab online for a monthly seminar where scholars present scientific research on international migration.",
      ],
      ["inside the Jane! exhibition", "inside the JANE! exhibition"],
      ["Tour the Cantor Arts Center exhibit on Jane Stanford's Gilded Age excess and mysterious death.", "The Cantor Arts Center exhibit explores Jane Stanford's Gilded Age excess and mysterious death."],
      [
        "Walk through California Current at the Cantor Arts Center, an exhibit of Bay Area art and histories asking how communities stay rooted amid change.",
        "California Current brings together Bay Area art and history at the Cantor Arts Center to explore how communities stay rooted amid change.",
      ],
      [
        "Tour California Current: Art and Histories from the Bay Area with Assistant Curator of Photography and New Media Maggie Dethloff.",
        "Tour California Current: Art and Histories from the Bay Area with Maggie Dethloff, assistant curator of photography and new media.",
      ],
      ["in Korean Minjung People's Art, at Lathrop Library.", "in the Korean Minjung (people's) art movement, at Lathrop Library."],
      [
        'Tour Cantor Arts Center\'s galleries on a guided "A Closer Look" walk that points out new details and connections in the art.',
        "Take a guided tour of the Cantor Arts Center galleries to discover new details and connections among selected works.",
      ],
      [
        "Walk through the indoor and outdoor galleries to see Rodin's sculptures with a guide.",
        "See Rodin's work in the galleries and sculpture garden on a guided tour of Cantor Arts Center.",
      ],
      [
        /^Sit in weekly meditation with the Buddhist Community at Stanford, open to all experience levels\.$/g,
        "Join the Buddhist Community at Stanford for a weekly meditation session open to all experience levels.",
      ],
      [
        "Browse the David Rumsey Map Center's decennial exhibit reflecting on ten years of its collections.",
        "See highlights from the David Rumsey Map Center's collections in a tenth-anniversary exhibit.",
      ],
      [
        "Play Timescape: Charles Dickens' Dilemma, a game-night session at Hohbach Hall on the Stanford campus.",
        "Play Timescape: Charles Dickens' Dilemma at a Stanford game night in Hohbach Hall.",
      ],
      [
        "Hear University Organist Robert Huw Morgan play festive seasonal organ works on Sunday afternoon at Stanford, with free admission and donations accepted.",
        "Hear University Organist Robert Huw Morgan play holiday music at Stanford on Sunday afternoon. Admission is free. Donations are welcome.",
      ],
      [
        "Browse photobooks and magazines tracing how early photography reshaped art history at the McMurtry Building.",
        "At the McMurtry Building, browse photobooks and magazines that trace how early photography reshaped art history.",
      ],
      [
        "See Patty Chang's surfacing, an exhibit treating the ocean as a physical, geopolitical and symbolic space tied to collection " +
          "and recollection.",
        "Patty Chang's exhibit \"surfacing\" explores the ocean as a physical, geopolitical, and symbolic space through the themes of " +
          "collecting and remembering.",
      ],
    ],
  },
  "NHL": {
    description: [
      [
        /^San Jose Sharks home game vs\. (?!Opponent\b|[Tt]he\b)([\p{L}\d][\p{L}\d .’'-]*) at SAP Center\.$/gu,
        "The San Jose Sharks host the $1 at SAP Center.",
      ],
    ],
    blurb: [
      ["Catch the Sharks skate", "Watch the Sharks skate"],
      ["Catch the Sharks host", "Watch the Sharks host"],
    ],
  },
  "San Jose Theaters": {
    title: [
      [/^Vir Das: I say we Run!$/g, "Vir Das: I Say We Run!"],
      [/^Jess Lee Radiant (\d{4}) North America Tour-\s+San Jose$/g, "Jess Lee Radiant $1 North America Tour — San Jose"],
      COME_FROM_AWAY_NAME_EDIT,
      // The act's own spelling: https://valerieamyband.com/home
      ["Valeire: A Tribute to Amy Winehouse", "Valerie: A Tribute to Amy Winehouse"],
      // The venue's announcement spells the artist and tour name with accents.
      [/^Natalia Jimenez\. La Jimenez$/gi, "Natalia Jiménez — La Jiménez"],
      // https://www.nederlanderconcerts.com/event/luka-sulic-1
      [/^Luka Sulic (?:of 2Cellos|\(formerly of 2Cellos\))$/gi, "Luka Sulic (formerly of 2CELLOS)"],
    ],
    description: [
      [
        /^On ([A-Z][a-z]+ \d{1,2}, \d{4}), Sami Beigi takes the stage at San Jose Civic for an unforgettable night of Persian pop music\./g,
        "Sami Beigi performs Persian pop at San Jose Civic on $1.",
      ],
      [
        "a special one-act presentation of The San Jose Nutcracker ideal for families",
        "a special one-act presentation of The San Jose Nutcracker. It's ideal for families",
      ],
      [
        /^The perfect introduction to The Nutcracker for young audiences\. Step into the magic of the holiday season with Once Upon a Nutcracker!$/g,
        "This holiday performance introduces young audiences to The Nutcracker.",
      ],
      [
        "Show Cancelled Due to a family emergency, Jamey Johnson's performance at the San Jose Civic on " +
        "Wednesday, Dec. 9 has been cancelled. Refunds are available at point of purchase.",
        "Jamey Johnson's performance at the San Jose Civic on Wednesday, Dec. 9, was canceled due to a family " +
        "emergency. Refunds are available at the point of purchase.",
      ],
      [
        'Flans returns with their newest solo tour "Flans - Sin Control" Tour 2027. Come join Flans as they come for one night only to San Jose doing their first solo show in ages.',
        "Flans brings its 2027 Sin Control Tour to San Jose for one night. It's the group's first solo show in ages.",
      ],
      [
        /^San Jose Jazz is proud to present (.+?) at The California Theatre, as part of the celebrations for the theatre's (\d+(?:st|nd|rd|th)) anniversary and San Jose's (\d+(?:st|nd|rd|th))\./g,
        "San Jose Jazz presents $1 at the California Theatre as part of celebrations marking the theater's $2 anniversary and San José's $3.",
      ],
      [
        /marking the theater's (\d+(?:st|nd|rd|th)) anniversary and San José's (\d+(?:st|nd|rd|th))\./g,
        "marking the $1 anniversary of the theater and the $2 anniversary of San José.",
      ],
      [
        "Celebrate Symphony San Jose's 25th Anniversary Season by viewing the Pictures At An Exhibition show at the historic California Theatre!",
        "At the historic California Theatre, Symphony San Jose performs Pictures at an Exhibition as part of its 25th anniversary season.",
      ],
      [
        "K-Pop revue with live vocals, choreography, bold costuming and cinematic visuals",
        "K-pop revue with live vocals, choreography, bold costumes, and cinematic visuals",
      ],
      [
        "Two major stars of norteño music come together to bring their music, talent, and career to every corner of the United States.",
        "Two major norteño acts come together to bring their music and talent to audiences across the United States.",
      ],
      [
        /^For 29 years, sharing the joy of the holiday season through music has filled my heart\. What began as a simple idea has blossomed into a cherished tradition, and I'm honored to be part of it\.$/g,
        "Dave Koz has celebrated the holidays through music for 29 years. His Christmas tour grew from a simple idea into a tradition.",
      ],
      ["Alex returns to the global stages with Allexcited", "Alex returns to stages around the world with Allexcited"],
      ['"Eterna Tour 2026".', '"Eterna Tour 2026."'],
      ['"Hope For Civilization".', '"Hope For Civilization."'],
      ["! * Tickets go on sale", "! Tickets go on sale"],
      [
        "Sunami is bringing Holiday In The Bay to San Jose Civic on Saturday, December 26th! Tickets go on sale Friday, October 23rd @ 10 AM.",
        "Sunami brings Holiday in the Bay to San Jose Civic on Saturday, December 26. Tickets were scheduled to go on sale Friday, October 23, at 10 AM.",
      ],
      ["HA*ASH,", "Ha*Ash,"],
      ["NO ME Hablen De Amor", "No Me Hablen De Amor"],
      ["Valerie: A Tribute to Amy Winehouse, pays", "Valerie: A Tribute to Amy Winehouse pays"],
      [
        "Dive into the heartfelt melodies as Valerie: A Tribute to Amy Winehouse pays sincere homage to one of the most influential and distinctive voices of the 21st century.",
        "Valerie pays tribute to Amy Winehouse with music from the early 21st century.",
      ],
      [
        "Jubin Nautiyal, one of India's most celebrated playback singers and live performers, brings his soulful voice and unforgettable music to the Bay Area for the first time.",
        "Indian playback singer Jubin Nautiyal performs at San Jose Civic.",
      ],
      [
        /Jess Lee is one of Mando-pop['’]s most powerful and recognizable voices, known for her soaring high notes, emotional delivery, and unforgettable live performances\./g,
        "Mando-pop singer Jess Lee brings her Radiant tour to San Jose Civic.",
      ],
      [
        "Vir Das is an Emmy-winning comedian, actor, and one of the most global voices in stand-up today.",
        "Vir Das is an Emmy-winning comedian and actor.",
      ],
      ["Love, Music & Emotions Love is more", "Love, Music & Emotions. Love is more"],
      ["awe-inspiring locations like never seen before in", "awe-inspiring locations in"],
      ["NorCal Academy of Performing Arts Presents Disney's Frozen:", "NorCal Academy of Performing Arts presents Disney's Frozen:"],
      ["The Broadway Musical Don't let winter freeze", "The Broadway Musical. Don't let winter freeze"],
      ["Internationally acclaimed cellist, composer, and former member of the global phenomenon 2CELLOS, Luka Sulic announces", "Luka Sulic, an internationally acclaimed cellist, composer, and former member of the global phenomenon 2CELLOS, announces"],
      // The Civic's event page describes the set beyond the one-sentence preview.
      [
        /^Natalia Jiménez's international success continues to soar\.$/g,
        'On her "La Jiménez" tour, Natalia Jiménez performs hits from her years with La Quinta Estación and her solo career.',
      ],
      [
        /\bWay ?V is a Chinese boy band, debuting in China in January 2019 with their impressive single "Regular\." Way ?V has gained acclaim both in Asia and internationally\./g,
        'WayV is a Chinese boy band that debuted in China in January 2019 with the single "Regular." The group has gained acclaim in Asia and beyond.',
      ],
      [
        "Celebrate the final show of Symphony San Jose's 25th Anniversary Season!",
        "This program closes Symphony San Jose's 25th anniversary season.",
      ],
      [
        /Roy Orbison Returns is a (\d+)-minute live performance of Roy Orbison's most popular songs with humor, personal and professional history\./g,
        "The $1-minute show combines live performances of Roy Orbison's most popular songs with humor and stories about his life and career.",
      ],
      [
        "Celebrate Symphony San Jose's 25th Anniversary Season by using the force and attending \"Star Wars: A New Hope\" at the San " +
          "Jose Center for the Performing Arts!",
        "See \"Star Wars: A New Hope\" at the San Jose Center for the Performing Arts as part of Symphony San Jose's 25th anniversary " +
          "season.",
      ],
      [
        "Celebrate the holidays and Symphony San Jose's 25th Anniversary Season by seeing a production of The San Jose Nutcracker at " +
          "the California Theatre!",
        "The California Theatre hosts \"The San Jose Nutcracker\" as part of Symphony San Jose's 25th anniversary season.",
      ],
      [
        "Celebrate Symphony San Jose's 25th Anniversary Season and the holidays by seeing the symphony's Holiday Spectacular at the " +
          "California Theatre!",
        "Symphony San Jose brings its Holiday Spectacular to the California Theatre as part of its 25th anniversary season.",
      ],
      [
        "Celebrate Symphony San Jose's 25th Anniversary Season by taking in the Concerto for Orchestra at the California Theatre!",
        "Hear \"Concerto for Orchestra\" at the California Theatre as part of Symphony San Jose's 25th anniversary season.",
      ],
      [
        /Celebrate Symphony San Jose's (\d+(?:st|nd|rd|th)) Anniversary Season and a big milestone for the California Theatre!/g,
        "Celebrate Symphony San Jose's $1 anniversary season and a milestone for the California Theatre.",
      ],
      [
        /Celebrate Symphony San Jose's (\d+(?:st|nd|rd|th)) Anniversary Season with a classic!/g,
        "Celebrate Symphony San Jose's $1 anniversary season with a classic.",
      ],
      [
        "All New Every Year! Shen Yun's grand production immerses you in stories and legends reaching back to the most distant " +
          "past.",
        "Shen Yun presents a new production each year, bringing ancient stories and legends to the stage.",
      ],
      [
        "Fonseca brings his \"Antes Que El Tiempo Se Vaya\" tour to San Jose! Be ready to dance to his greatest hits. Don't miss this " +
          "spectacular performance.",
        "Fonseca brings his \"Antes Que El Tiempo Se Vaya\" tour to San Jose. Dance to his greatest hits.",
      ],
    ],
    blurb: [
      [
        /^Hear Persian pop singer Sami Beigi perform a full live set on the San Jose Civic stage ([A-Z][a-z]+day) night\.$/g,
        "Hear Persian pop singer Sami Beigi perform a full set at San Jose Civic on $1 night.",
      ],
      [
        "Watch Love Actually on the big screen while a live orchestra plays the score beneath it.",
        "Watch Love Actually on the big screen as a live orchestra plays the score.",
      ],
      // New Ballet stages the full production. Symphony San Jose accompanies it.
      // https://newballet.com/nutcracker
      [
        /^Watch Symphony San Jose's (?:full )?production of The San Jose Nutcracker at the California Theatre(?: during their 25th Anniversary Season)?\.$/g,
        "See New Ballet perform The San Jose Nutcracker in full at the California Theatre, with live music by Symphony San Jose.",
      ],
      [
        /^Watch a shortened, kid-friendly staging of The Nutcracker made for young audiences\.$/g,
        "Watch a shortened staging of The Nutcracker for children.",
      ],
      [
        "See Flans perform her first solo show in ages, part of the Sin Control Tour, on a Thursday night.",
        "See Flans perform on a Thursday night as part of the Sin Control Tour. It's the group's first solo show in ages.",
      ],
      [
        "Hear Mando-pop singer Jess Lee perform her high-note ballads live at San Jose Civic on her North America tour.",
        "Hear Mando-pop singer Jess Lee perform ballads with soaring high notes at San Jose Civic on her North America tour.",
      ],
      [
        "K-Pop revue with live vocals, choreography, bold costumes and cinematic visuals",
        "K-pop revue with live vocals, choreography, bold costumes, and cinematic visuals",
      ],
      [
        "Hear Sunami perform Holiday in the Bay live at San Jose Civic.",
        "Catch Sunami live at San Jose Civic for Holiday in the Bay.",
      ],
      COME_FROM_AWAY_NAME_EDIT,
      [/See Panchiko perform at San Jose Civic as part of their USA Spring Tour, with doors for the (\d{1,2}:\d{2} [AP]M) show\./g, "See Panchiko's $1 show at San Jose Civic on their USA Spring Tour."],
      ["perform on their Born This Way tour stop.", "perform on their Born This Way tour."],
      [
        /^See Les Misérables on stage at San Jose's Montgomery Theater, a production listed in the family category\.$/g,
        "See Les Misérables on stage at the Montgomery Theater in San José.",
      ],
      [
        "Hear Symphony San Jose perform Ode to Joy at the California Theatre, a concert celebrating the orchestra's 25th Anniversary Season.",
        "Symphony San Jose celebrates its 25th anniversary season with Ode to Joy at the California Theatre.",
      ],
      [
        /Hear Symphony San Jose play at the California Theatre, with the theater's organ featured, during the orchestra's (\d+th) anniversary season\./g,
        "Symphony San Jose celebrates its $1 anniversary season with a concert featuring the organ at the California Theatre.",
      ],
      [
        "Hear Symphony San Jose perform Concerto for Orchestra at the California Theatre for its 25th anniversary season.",
        "For its 25th anniversary season, Symphony San Jose performs \"Concerto for Orchestra\" at the California Theatre.",
      ],
      [
        "Watch New Ballet dance The Sleeping Beauty with Symphony San Jose at the California Theatre, part of the symphony's 25th " +
          "Anniversary Season.",
        "New Ballet dances \"The Sleeping Beauty\" at the California Theatre with Symphony San Jose as part of the orchestra's 25th " +
          "anniversary season.",
      ],
      [
        "Hear Mando-pop singer Jess Lee perform ballads with soaring high notes at San Jose Civic on her North America tour.",
        "Mando-pop singer Jess Lee brings her ballads and soaring high notes to San Jose Civic on her North America tour.",
      ],
      [
        "Hear Fonseca perform his greatest hits from the Antes Que El Tiempo Se Vaya tour and dance along at San Jose Civic.",
        "Dance to Fonseca's greatest hits when his \"Antes Que El Tiempo Se Vaya\" tour stops at San Jose Civic.",
      ],
      [
        "Hear six-time Grammy-winning vocalist Samara Joy perform at the California Theatre, presented by San Jose Jazz.",
        "San Jose Jazz presents six-time Grammy-winning vocalist Samara Joy in concert at the California Theatre.",
      ],
    ],
  },
  "City Lights Theater": {
    blurb: [
      [
        "See a staged production of Dream Hou$e performed live by City Lights Theater Company at a Sunday matinee.",
        "See City Lights Theater Company perform Dream Hou$e at a Sunday matinee.",
      ],
    ],
  },
  "MACLA": {
    description: [
      [
        "A group exhibition of textile works by five California artists exploring history, migration and activism.",
        "Five California artists explore history, migration, and activism through textile art in this group exhibition.",
      ],
    ],
    blurb: [
      [
        "See textile works by five California artists that draw on history, migration, and activism in this group exhibition.",
        "Explore history, migration, and activism through textile works by five California artists in this group exhibition.",
      ],
    ],
  },
  "ICA San José": {
    blurb: [
      [
        "See the Queer American Memorials exhibition on view at ICA San José.",
        "See the Queer American Memorials exhibition at ICA San José.",
      ],
    ],
  },
  "Los Altos Stage Company": {
    blurb: [
      [
        "Catch a Thursday night performance of the stage production Floyd Collins in the Bus Barn's theater.",
        "See Floyd Collins on stage at Bus Barn Theater on Thursday night.",
      ],
    ],
  },
  "Palo Alto Players": {
    description: [
      [
        /^Runs Fri, Jun (\d{1,2}) – Sun, Jun (\d{1,2})\.$/g,
        "The show runs from Friday, June $1, through Sunday, June $2.",
      ],
      [
        "Runs Fri, Jan 15 – Sun, Jan 31.",
        "The show runs from Friday, January 15, through Sunday, January 31.",
      ],
      [
        "Runs Fri, Apr 23 – Sun, May 9.",
        "The show runs from Friday, April 23, through Sunday, May 9.",
      ],
    ],
    blurb: [
      [
        "See a stage production of On Golden Pond at Lucie Stern Theatre on a Friday evening.",
        'See "On Golden Pond" at Lucie Stern Theatre on Friday evening.',
      ],
    ],
  },
  "TheatreWorks Silicon Valley": {
    description: [
      [
        "Seven-time Emmy Award-winning writer Mark Saltzman illuminates the beautiful coming-of-age story revealing the truth behind the fairy tale between Alice Liddell—the real-life inspiration of Lewis Carroll's classic tale—and Prince Leopold, Queen Victoria's youngest son.",
        ALICE_STORY_INTRO,
      ],
      [
        "In this coming-of-age story, seven-time Emmy Award-winning writer Mark Saltzman explores the relationship between " +
          "Alice Liddell, who inspired Lewis Carroll's classic tale, and Prince Leopold, Queen Victoria's youngest son.",
        ALICE_STORY_INTRO,
      ],
      // Both the season listing and the original producer credit Karen Zacarías.
      // https://theatreworks.org/Mainstage/ and https://www.guthrietheater.org/about/our-history/
      [/\bKaren Zacarias\b/g, "Karen Zacarías"],
      [
        "A Wild West classic. Honoring the original while cracking it wide open, Karen Zacarías' storytelling is a living, " +
          "breathing world of the American frontier as told by voices too often left out of the legend.",
        "Karen Zacarías retells a Wild West classic through the voices of people often left out of stories about the American " +
          "frontier.",
      ],
      ["The play unfolds in the vast Wyoming prairies,", "The play unfolds on Wyoming's vast prairies,"],
      [
        "Set against the vibrant music scene of the 1950s and 1960s, the journey follows love, resilience, the sort of friendships that shape a life—and a career that changed music forever.",
        "Set in the vibrant music scene of the 1950s and 1960s, the show explores how love, resilience, and friendship shaped King's life and career.",
      ],
      [
        "Featuring Bay Area theatre veteran Aldo Billingslea as the fabled cowboy, Shane reminds us that true heroism " +
          "isn't always about the fastest draw—it's about doing the right thing when it counts.",
        "Bay Area theater veteran Aldo Billingslea plays the cowboy in Shane, a story about the courage it takes to do the " +
          "right thing.",
      ],
      [
        "Featuring a thrilling lineup of iconic hits including \"You've Got a Friend,\" \"It's Too Late,\" and \"You Make Me " +
          "Feel Like a Natural Woman,\" Beautiful makes you laugh, tear up, and leave the theatre humming all the way home.",
        "The musical features hits including \"You've Got a Friend,\" \"It's Too Late,\" and \"You Make Me Feel Like a Natural " +
          "Woman.\"",
      ],
    ],
    blurb: [
      [
        "Watch the true story of Carole King's rise from teenage songwriter to chart-topping icon unfold in song at " +
          "Mountain View Center for the Performing Arts.",
        "Follow Carole King's rise from teenage songwriter to chart-topping star in this musical at Mountain View Center " +
          "for the Performing Arts.",
      ],
      [
        "Watch a Wild West drama unfold on the Wyoming prairie, told through voices often left out of the legend.",
        "This drama set on the Wyoming prairie gives voice to people often left out of Wild West legends.",
      ],
    ],
  },
  "South Bay Musical Theatre": {
    title: [COME_FROM_AWAY_NAME_EDIT],
    description: [
      [
        "Music by: Leonard Bernstein. Book adapted from Voltaire by: Hugh Wheeler.",
        "Music by Leonard Bernstein. Book adapted from Voltaire by Hugh Wheeler.",
      ],
      [
        /^At (\d{1,2}:\d{2} [ap]\.m\.) Created and directed by Brad Handshy\. From Brad Handshy, the creator of SBMT's beloved "Broadway By The Decade" series, comes a new concert with a twist: every song will be funny\./g,
        MUSICOMEDY_DESCRIPTION,
      ],
      [
        /At (\d{1,2}:\d{2} [ap]\.m\.), South Bay Musical Theatre presents a concert of comic songs created and directed by Brad Handshy\. He also created the company's "Broadway By The Decade" series\./g,
        MUSICOMEDY_DESCRIPTION,
      ],
    ],
    blurb: [
      COME_FROM_AWAY_NAME_EDIT,
      [
        /^See a staging of South Pacific at Saratoga Civic Theater, a live theater production in the arts lineup\.$/g,
        "See South Pacific on stage at Saratoga Civic Theater.",
      ],
      [
        /^Watch South Pacific performed live on stage at Saratoga Civic Theater as part of the local arts calendar\.$/g,
        "See South Pacific on stage at Saratoga Civic Theater.",
      ],
      [
        "Hear Bernstein's Candide performed in concert, with book by Hugh Wheeler and lyrics by Richard Wilbur.",
        "Hear Bernstein's \"Candide\" in concert, with a book by Hugh Wheeler and lyrics by Richard Wilbur.",
      ],
    ],
  },
  "Santa Clara University": {
    title: [
      [/^Idea Lab Build Your Product and Your Team$/g, "Idea Lab: Build Your Product and Your Team"],
      ["New! Ma in Social Impact Leadership Informational Session", "New! MA in Social Impact Leadership Informational Session"],
      ["Women's Basketball vs Gcu", "Women's Basketball vs GCU"],
      ["Mass of Remembrance: Uca Salvadoran Martyrs", "Mass of Remembrance: UCA Salvadoran Martyrs"],
      ["Brown Bag in the Humanities featuring:", "Brown Bag in the Humanities featuring"],
      ['"Why Don\'t They Just Come Here the Right Way?" a Day of', '"Why Don\'t They Just Come Here the Right Way?" A Day of'],
    ],
    venue: [
      [/^Benson Memorial Center- (?=\S)/g, "Benson Memorial Center - "],
      [/^St\.(?=Clare Room\b)/g, "St. "],
      [/^Lucas Hall Santa Clara University$/g, "Lucas Hall, Santa Clara University"],
      // https://www.scu.edu/business/about/lucashall/rooms/available-spaces/
      [/^Lucas Hall, Forbes Family Conference Room,\s*126$/g, "Lucas Hall, Forbes Family Conference Room 126"],
      SCU_MISSION_NAME_EDIT,
    ],
    attendanceNote: [
      ...appendedNoteEdits(
        "Ages 6 and up. Seating is reserved. Check the box office for availability for the 4:30 PM show.",
        "Ages 6 and up. Seating is reserved. Ask the box office if tickets are available for the 4:30 PM show.",
      ),
    ],
    description: [
      [
        "Join the College for this panel featuring local, statewide and internationally-situated dance artists.",
        "Join the College for a panel featuring dance artists based locally, across the state, and abroad.",
      ],
      [
        '"Listen with the Ear of the Heart" counseled St. Benedict to his monks in the 6th Century.',
        'In the 6th century, St. Benedict counseled his monks to "listen with the ear of the heart."',
      ],
      [
        /^Finding an article you need shouldn't feel like an endless loop\. Enter: Lib ?Key, a tool designed to connect you to articles more quickly\.$/g,
        "Learn how to use LibKey to access articles faster.",
      ],
      [
        "Join Santa Clara Women's Basketball as the Broncos take on Montana State on Monday, December 21, at 1:00 PM at the Leavey Center!",
        "Santa Clara's women's basketball team hosts Montana State at the Leavey Center on Monday, December 21, at 1:00 PM.",
      ],
      [
        "Join Santa Clara Women's Basketball as the Broncos take on Dominican on Monday, December 28, at 7:00 PM at the Leavey Center!",
        "Santa Clara's women's basketball team hosts Dominican at the Leavey Center on Monday, December 28, at 7:00 PM.",
      ],
      [
        "Join Santa Clara Men's Basketball as the Broncos take on Dominican on Tuesday, December 29, at 5:00 PM at the Leavey Center!",
        "Santa Clara's men's basketball team hosts Dominican at the Leavey Center on Tuesday, December 29, at 5:00 PM.",
      ],
      [
        "Join Santa Clara Women's Basketball as the Broncos take on Portland on Saturday, January 2, at 1:00 PM at the Leavey Center!",
        "Santa Clara's women's basketball team hosts Portland at the Leavey Center on Saturday, January 2, at 1:00 PM.",
      ],
      [
        "Join Santa Clara Men's Basketball as the Broncos take on San Francisco on Thursday, January 7, at 8:00 PM at the Leavey Center!",
        "Santa Clara's men's basketball team hosts San Francisco at the Leavey Center on Thursday, January 7, at 8:00 PM.",
      ],
      [
        /^I ?Sing's December Concert [-–—] Night Three\.?$/gi,
        "iSing gives the third performance of its December concert.",
      ],
      [
        "Join the SCU community in partnership with Unidas Somos Mas Fuertes to celebrate the annual Posadas Celebration on Friday, December 4th from 6 PM - 9 PM at the Locatelli Center.",
        "The Santa Clara University community and Unidas Somos Mas Fuertes will celebrate the annual Posadas at the Locatelli Center on Friday, December 4, from 6 to 9 PM.",
      ],
      // The Chorale lists an evening performance and a matinee of the same program.
      // https://www.scc.org/december-peace-on-earth.html
      [/^Santa Clara Chorale's December Concert, Night One$/g, "The Santa Clara Chorale gives the first performance of its December concert."],
      [/^Santa Clara Chorale's December Concert Night Two$/g, "The Santa Clara Chorale gives the second performance of its December concert."],
      ["Peninsula Women's Chorus's December Concert", ""],
      ["The Choral Project's December Concert", ""],
      [
        /^Hosted by the Department of Classics and Ancient Studies and the Department of Anthropology\.?$/g,
        "The Department of Classics and Ancient Studies and the Department of Anthropology host the showcase.",
      ],
      [
        "Join Santa Clara Women's Basketball as the Broncos take on UC Santa Cruz on Sunday, December 6, at 1:00 PM at the Leavey Center!",
        "Santa Clara's women's basketball team hosts UC Santa Cruz at the Leavey Center on Sunday, December 6, at 1:00 PM.",
      ],
      [
        "Join us for the 25th presentation of the re-enactment of Our Lady of Guadalupe presented by parishioners from our local Sacred Heart Parish, popular Teatro Corazon.",
        "Parishioners from Sacred Heart Parish's Teatro Corazón present the 25th reenactment of the story of Our Lady of Guadalupe.",
      ],
      ["Benson Parlor A Wed, Dec.", "Benson Parlor A. Wed, Dec."],
      ["Benson Parlor A Open call walk-in auditions, no-prep needed.", "Benson Parlor A. These are walk-in auditions. No preparation is needed."],
      ["Director: Pauline Locsin Faculty Advisor: David Popalisky December", "Pauline Locsin directs, with David Popalisky as faculty advisor. Performances run December"],
      [/(Performances run December \d{1,2}) - (\d{1,2}, \d{4}) \(Thu ([\d:]+ [AP]M), Fri ([\d:]+ [AP]M) & ([\d:]+ [AP]M)\)$/g, "$1–$2 (Thursday at $3 and Friday at $4 and $5)."],
      ["Open to the Silicon Valley, hosted by SCU.", "Open to the Silicon Valley community and hosted by SCU."],
      ["Open to the Silicon Valley community and hosted by SCU. Come and find your next connection or opportunity.", "Santa Clara University hosts this networking meetup, which is open to the Silicon Valley community."],
      ["Join Christopher Tirres for a workshop on what Catholic social teaching says about poverty and why those teachings matter today.", "Join Christopher Tirres for a workshop on how Catholic social teaching addresses poverty and why those ideas matter today."],
      ["Cantabile Youth Singer's", "Cantabile Youth Singers'"],
      // The English department's faculty profile uses KB Brookins.
      // https://www.scu.edu/cas/english/faculty--staff/kb-brookins/
      ["Kb Brookins", "KB Brookins"],
      ["Night 1 - November 18, 2026 Night 2 - November 19, 2026", "Night 1: November 18, 2026; Night 2: November 19, 2026."],
      [/^Night 1 - ([A-Z][a-z]+ \d{1,2}, \d{4}) Night 2 - ([A-Z][a-z]+ \d{1,2}, \d{4})$/g, "Night 1 is $1. Night 2 is $2."],
      ["invite you to celebrate Transgender Day of Remembrance ", "invite you to the Transgender Day of Remembrance "],
      [/Stanford University\s*\/\s*(?:Slac|SLAC)\b/g, "Stanford University / SLAC"],
      ["a special Commemorative Mass honoring", "a special commemorative Mass honoring"],
      [/\ba Q & A with\b/g, "a Q&A with"],
      [/ - with a focus on Zinemaking(?=$| [A-Z])/g, ", with a focus on zinemaking."],
      [/\bFood justice eco-burritos will be provided$/g, "$&."],
      ["The music of Jennifer Higdon and George Crumb Melinda Martinez Becker, mezzo-soprano • Megan Chartier, cello Margaret Halbig and Teresa McCollough, piano", "The music of Jennifer Higdon and George Crumb. Melinda Martinez Becker, mezzo-soprano; Megan Chartier, cello; Margaret Halbig and Teresa McCollough, piano."],
      ["Shoreline Piano Trio Menghua Lin, piano • Sue-mi Shin, violin • Katie Youn, cello", "Shoreline Piano Trio: Menghua Lin, piano; Sue-mi Shin, violin; and Katie Youn, cello."],
      ["Santa Clara University, Bay Area's Univision, and the Mexican Consulate", "Santa Clara University, the Bay Area's Univision, and the Mexican Consulate"],
      ["at the Forge. Only requirements are closed-toed", "at the Forge. The only requirements are closed-toed"],
      ["By Oscar Wilde Directed by Kimberly Mohne Hill November", "By Oscar Wilde. Directed by Kimberly Mohne Hill. November"],
      [/November 6 - 15 \(Thu-Sat 8 PM, Sun 2 PM\)$/g, "November 6 - 15 (Thu-Sat 8 PM, Sun 2 PM)."],
      [/^"So, if you want to really hurt me, talk badly about my language\. Ethnic identity is twin skin to linguistic identity\. I am my language\.$/g, '"So, if you want to really hurt me, talk badly about my language. Ethnic identity is twin skin to linguistic identity. I am my language."'],
      [
        /^I Sing's December Concert - Night One\.?$/g,
        "The first night of iSing's December concert.",
      ],
      [
        /Celebrate the magic of Christmas with our special evening Mass services at (\d{1,2}(?::\d{2})? PM)\./g,
        "Celebrate Christmas with us at the $1 Mass.",
      ],
      [
        /Wednesday Student Mass at (\d{1,2}(?::\d{2})? PM) at Mission Santa Clara\./g,
        "Student Mass at Mission Santa Clara begins at $1 on Wednesday.",
      ],
      [
        "Interested in leading complex organizations to build a more humane, just and sustainable world? Consider the MA in Social Impact Leadership program at SCU!",
        "Interested in leading complex organizations to build a more humane, just, and sustainable world? Learn about Santa Clara University's MA in Social Impact Leadership.",
      ],
      [
        "Join Santa Clara Women's Basketball as the Broncos take on LMU on Saturday, January 9, at 1:00 PM at the Leavey Center!",
        "Santa Clara's women's basketball team hosts LMU at the Leavey Center on Saturday, January 9, at 1:00 PM.",
      ],
    ],
    blurb: [
      [
        "Work hands-on in a winter workshop that helps you turn an idea into a product you can build and shape the team behind it.",
        "Learn how to develop a product and build a team at this hands-on winter workshop.",
      ],
      [
        "mental health accompaniment, in a Saturday morning session",
        "mental health accompaniment in a Saturday morning session",
      ],
      // Normalize the venue spelling before matching the cached concert blurbs.
      SCU_MISSION_NAME_EDIT,
      [
        /^Watch parishioners from Sacred Heart Parish and Teatro Corazon perform the (\d+(?:st|nd|rd|th)) re-enactment of Our Lady of Guadalupe at Mission Santa Clara\.$/g,
        "Watch parishioners from Sacred Heart Parish's Teatro Corazón present the $1 reenactment of the story of Our Lady of Guadalupe at Mission Santa Clara.",
      ],
      [
        "Hear iSing's holiday concert at Mission Santa Clara de Asís, a Saturday late-afternoon performance in the mission setting.",
        "Hear iSing's holiday concert at Mission Santa Clara de Asís late Saturday afternoon.",
      ],
      [
        "Hear The Choral Project perform its December concert in the setting of Mission Santa Clara de Asís.",
        "Hear The Choral Project's December concert at Mission Santa Clara de Asís.",
      ],
      [
        "Watch Santa Clara Women's Basketball host UC Santa Cruz at the Leavey Center, with a teddy bear donation and Daughter Date theme.",
        "Watch Santa Clara's women's basketball team host UC Santa Cruz at the Leavey Center for the Broncos Teddy Bear Donation and Daughter Date game.",
      ],
      [
        "Watch parishioners from Sacred Heart Parish and Teatro Corazon perform their re-enactment of Our Lady of Guadalupe at Mission Santa Clara.",
        "Watch Sacred Heart Parish's Teatro Corazón reenact the story of Our Lady of Guadalupe at Mission Santa Clara.",
      ],
      ["Kb Brookins", "KB Brookins"],
      ["Meet Executive MBA programs and alumni", "Meet Executive MBA program representatives and alumni"],
      ["Meet other Silicon Valley professionals at this Thursday evening networking session hosted by Santa Clara University, and look for your next connection or opportunity.", "Meet other Silicon Valley professionals at Santa Clara University's Thursday evening networking session."],
      [
        /Attend an evening Christmas Eve Mass at the historic mission church, one of the special holiday services held at (\d{1,2}(?::\d{2})? PM)\./g,
        "Attend the $1 Christmas Eve Mass at the historic mission church.",
      ],
      [
        "Attend a late-evening Christmas Eve Mass at the mission, one of the special holiday services held there.",
        "Attend a late Christmas Eve Mass at the mission.",
      ],
      [
        "Watch the Santa Clara Broncos women's basketball team host LMU, with a doggy bag holder giveaway at the game.",
        "Watch the Santa Clara Broncos host LMU in women's basketball. The game includes a doggy bag holder giveaway.",
      ],
      [
        "Watch Santa Clara Women's Basketball host Montana State at Leavey Center on Pajama Day, with a Build-A-Bronco giveaway.",
        "Watch Santa Clara's women's basketball team host Montana State at the Leavey Center on Pajama Day. The game includes a Build-A-Bronco giveaway.",
      ],
    ],
  },
  "Museum of American Heritage": {
    description: [
      [
        "Explore outer space built from tens of thousands of LEGO bricks by the Bay Area LEGO Users Group.",
        "See how the Bay Area LEGO Users Group recreated outer space with tens of thousands of LEGO bricks.",
      ],
    ],
  },
  "Computer History Museum": {
    description: [
      ["Postponed Due to Illness Where", "Postponed due to illness. Where"],
      [
        /Smart glasses are having a moment, surpassing all other wearables, with rapid market growth and projected revenues of more than (\$\d+(?:\.\d+)? billion) this year\./g,
        "Smart glasses are outpacing other wearables. The market is growing rapidly, with projected revenues of more than $1 this year.",
      ],
    ],
    blurb: [
      ["an arts-category program", "a program"],
    ],
  },
  "Golden State Road Warriors": {
    blurb: [
      [
        "Watch three wheelchair basketball games hosted by the Golden State Road Warriors, free to attend, with tip-offs starting in the morning.",
        "The Golden State Road Warriors host three wheelchair basketball games starting in the morning. Admission is free.",
      ],
      ["Sunday’s first game tips off", "Sunday's first game tips off"],
    ],
  },
  "Opera San José": {
    description: [
      [/^Fiddler on the Roof: (Tradition meets revolution\b)/g, "$1"],
      [
        "Tradition meets revolution in Opera San Jose's new production of Fiddler on the Roof. In a vibrant Jewish shtetl on the eve of upheaval, Tevye, the enduring dairyman, grapples with his daughters' dreams of love while clinging to the customs that provide his world's structural integrity.",
        "Tradition meets revolution in Opera San José's new production of Fiddler on the Roof. In a vibrant Jewish shtetl on the eve of upheaval, Tevye the dairyman struggles to reconcile his daughters' hopes for love with the customs that hold his world together.",
      ],
      ["Opera San Jose's new production of Fiddler on the Roof", "Opera San José's new production of Fiddler on the Roof"],
      // The imported preview is clipped after "destructive […]". Sentence
      // cleanup strands its preceding initial; remove only that unfinished
      // suffix, leaving complete or newly expanded source wording intact.
      [/(\.) Chronicling the moral and emotional turmoil surrounding the Manhattan Project, this opera dramatizes the high[\u00ad-]?stakes days when J\.$/g, "$1"],
      [
        "The gripping intensity of John Adams's Doctor Atomic arrives in an all-new production at the California Theatre, led by visionary General Director Shawna Lucey.",
        "General Director Shawna Lucey leads a new production of John Adams's Doctor Atomic at the California Theatre.",
      ],
    ],
    blurb: [
      ["Watch Opera San Jose's production of Fiddler on the Roof", "Watch Opera San José's production of Fiddler on the Roof"],
    ],
  },
};

// Title normalization accents San José while some sources use San Jose.
// Fold that known place-name variant, preserving other language distinctions,
// and ignore end punctuation when comparing the complete fields.
export function isTitleOnlyDescription(title, description) {
  if (typeof title !== "string" || typeof description !== "string") return false;
  const normalize = text => text.normalize("NFC").toLowerCase()
    .replace(/\s+/g, " ").trim().replace(/[.!?]+$/u, "").trimEnd()
    .replace(/(?<![\p{L}\p{N}_])san josé(?![\p{L}\p{N}_])/gu, "san jose");
  return Boolean(normalize(title)) && normalize(title) === normalize(description);
}

/** Return an event with only its reviewed display-copy phrases repaired.
 * The source-text cache fingerprint must be computed before this display pass:
 * punctuation repairs do not warrant regenerating already source-bound blurbs. */
export function polishReviewedEventCopy(event) {
  const next = { ...event };
  if (isTitleOnlyDescription(next.title, next.description)) next.description = "";
  const worshipTitlePrefix = "University Public Worship: ";
  if (next.source === "Stanford Events" && typeof next.title === "string"
      && next.title.startsWith(worshipTitlePrefix)
      && isTitleOnlyDescription(next.title.slice(worshipTitlePrefix.length), next.description)) {
    next.description = "";
  }
  const fields = EDITS[event.source];
  if (!fields) return next;
  for (const [field, edits] of Object.entries(fields)) {
    if (typeof next[field] !== "string") continue;
    for (const [before, after] of edits) {
      // Remove only complete placeholder descriptions. Later substantive copy
      // can include the same phrase.
      if (after === "") {
        if (next[field] === before) next[field] = "";
      } else {
        next[field] = next[field].replaceAll(before, after);
      }
    }
  }
  // These blurbs can come from the cache after the last seat fills. Keep
  // the booking status out of the cache so a cancellation can reopen a seat.
  if (next.registration === "full") {
    if (next.url === "https://sjpl.bibliocommons.com/events/69caccbe66c3387a9d054713"
        && next.blurb === "Young writers ages 7–11 (grades 2–5) can join a creative writing workshop series at the branch library.") {
      next.blurb = "The creative writing workshop for grades 2–5 (ages 7–11) is full.";
    }
    if (next.url === "https://paloalto.bibliocommons.com/events/69d5921cad384e40edb98a35"
        && next.blurb === "Join a reading and discussion group about big ideas, including why many people tie success to constant hustle and going it alone.") {
      next.blurb = "The December 20 discussion of Epicurus is full. The library offers a waitlist.";
    }
  }
  // The verified attendance note points readers to the Register button.
  if (next.source === "Stanford Events"
      && next.attendanceNote?.includes("RSVP using the Register button on Stanford's event page.")
      && next.description === "Join Maggie Dethloff, Assistant Curator of Photography and New Media, on this special tour of California Current: Art and Histories from the Bay Area. RSVP here.") {
    next.description = "Tour California Current: Art and Histories from the Bay Area with Maggie Dethloff, assistant curator of photography and new media.";
  }
  // Use the venue confirmed on the listing in reviewed Saratoga winter concert blurbs.
  if (next.source === "City Newsletter"
      && next.url === "https://www.saratogamusicboosters.org/events.html"
      && next.venue === "McAfee Performing Arts and Lecture Center"
      && typeof next.blurb === "string") {
    next.blurb = next.blurb
      .replace(
        /^(Hear Saratoga High School (?:choir and jazz|orchestra) students perform their winter concert) at the school\.$/,
        `$1 at the ${next.venue}.`,
      )
      .replace(
        /^(Hear Saratoga High School (?:choir and jazz|orchestra) students perform their winter concert), with community members (?:welcome to attend|invited to take a seat in the audience)\.$/,
        `$1 at the ${next.venue}. The public is welcome.`,
      )
      .replace(
        "Hear Saratoga High School band students perform their winter concert, with community members welcome to attend the evening show.",
        `Hear the Saratoga High School band play its winter concert at the ${next.venue}. The evening performance is open to the public.`,
      );
  }
  // The campus calendar uses this same preview for several Candlelight programs.
  if (next.source === "SJSU Events" && next.title === "Candlelight - Christmas Carols on Strings"
      && next.description === "Candlelight presents a unique concert experience featuring a diverse range of musical genres in an intimate and captivating setting.") {
    next.description = "A string quartet plays Christmas carols by candlelight at Hammer Theatre Center.";
  }
  if (next.source === "San Jose Public Library" && next.title === "Bascom Teens Reach Meeting"
      && typeof next.description === "string") {
    next.description = next.description
      .replace(
        "This program features fun volunteer opportunities, craft activities, games, "
          + "and chances to hang out with your peers and learn new skills and information.",
        "Teens can volunteer, make crafts, play games, spend time with their peers, and learn new skills.",
      )
      .replace(
        /(To join Teens Reach, you must be (\d+)[-–](\d+) years (?:of age,|old and).*?)The meeting is for ages \2[-–]\3 and takes place in (Group Study Room \d+)\./,
        "$1The meeting takes place in $4.",
      );
  }
  // Only remove the old invitation once the specific session fills or closes.
  // Keep waitlist instructions, pickup conditions and any new booking terms.
  if (["full", "closed"].includes(next.registration)) {
    if (next.source === "San Jose Public Library" && next.title === "Alum Rock 3D Printing Club"
        && typeof next.description === "string") {
      next.description = next.description.replace(
        /Registration opens (?:seven|\d+) days before the program\. The library recommends signing up early because space is limited\./,
        "Space is limited.",
      );
    }
    if (next.source === "Santa Clara County Library" && next.title === "Make Your Own Seasonal Soaps") {
      for (const field of ["description", "attendanceNote"]) {
        if (typeof next[field] === "string") next[field] = next[field].replace(SCCLD_LIMITED_SPACE_EDIT[1], "Space is limited.");
      }
    }
  }
  // https://www.sanjose.org/theaters/events/love-actually-concert
  if (next.source === "San Jose Theaters" && next.title === "Love Actually in Concert"
      && /^Relive the magic of one of the world['’]s most beloved festive films in a spectacular live-to-film concert experience\.$/.test(next.description)) {
    next.description = "A live orchestra performs the score as Love Actually plays on screen.";
  }
  // The source introduction can still invite signups after the booking window ends.
  // Keep the separate registration requirement and the instructions for attendees.
  if (next.source === "San Jose Public Library" && next.venue === "West Valley Library"
      && ["full", "closed"].includes(next.registration) && typeof next.description === "string") {
    next.description = next.description
      .replace(
        "Adults and seniors who would like a better understanding of artificial intelligence are invited to register for this free, interactive workshop at the West Valley Branch Library.",
        "This free, interactive workshop at the West Valley Branch Library introduces adults and seniors to artificial intelligence.",
      )
      .replace(
        /Children ages (\d+[-–]\d+) can register for this STEM program\. They'll explore viruses through/,
        "In this STEM program, children ages $1 explore viruses through",
      );
  }
  // Keep Tully's schedule and admission terms without promising medical results.
  // https://sjpl.bibliocommons.com/events/69b49bc4b6c4ac1fedc5a085
  if (next.source === "San Jose Public Library" && next.venue === "Tully Library"
      && next.title === "Tai Chi for Seniors" && typeof next.description === "string") {
    next.description = next.description.replace(
      /\s*Tai Chi improves strength, flexibility, aerobic conditioning, and balance\. It['’]s been proven to improve cardiovascular fitness, lower blood pressure, prevent falls, and help people who have arthritis\./i,
      "",
    ).trim();
    if (next.description.includes("Join us at Tully Library every Thursday for an hour of Tai Chi exercises.")
        && next.blurb === "Move through an hour of Tai Chi exercises built to boost balance, flexibility, and cardiovascular fitness.") {
      next.blurb = "Join other seniors for an hour of tai chi at Tully Library.";
    }
  }
  // The library keeps this boilerplate in its description after registration fills or closes.
  const signupNote = `${SJPL_ONLINE_SIGNUP_COPY} Space is limited.`;
  if (next.source === "San Jose Public Library" && ["full", "closed"].includes(next.registration)
      && next.attendanceNote?.includes(signupNote)) {
    next.attendanceNote = next.attendanceNote.replace(signupNote, "").trim() || undefined;
  }
  // Midpen leaves the registration deadline in place even at zero open spots.
  // The portal does not state a waitlist deadline.
  // https://volunteer.openspace.org/need/detail/?need_id=1338581
  if (next.source === "Midpen Open Space" && next.registration === "full"
      && /^https:\/\/(?:www\.)?openspace\.org\/events\/volunteer-projects\//.test(next.url || "") && typeof next.attendanceNote === "string") {
    next.attendanceNote = next.attendanceNote.replace(
      /\bRegister by ([A-Za-z]+ \d{1,2}, \d{4})\./,
      "The registration deadline is $1. Check the project page for waitlist options.",
    );
  }
  // The Tully class retains in-person signup instructions even when full.
  // Keep availability in the live badge, out of the reusable class blurb.
  // https://sjpl.bibliocommons.com/v2/events/6a95d33a36204e08fbb88e5a
  if (next.source === "San Jose Public Library" && next.title === "Vietnamese Class for Kids"
      && next.venue === "Tully Library" && ["full", "closed"].includes(next.registration)) {
    if (typeof next.description === "string") {
      next.description = next.description.replace(
        "Registration is required in person at Tully Library.",
        "When space is available, registration is in person at Tully Library.",
      );
    }
    if (typeof next.blurb === "string") {
      next.blurb = next.blurb.replace(
        /Kids ages (\d+) to (\d+) can practice speaking, reading, and writing in Vietnamese and learn basic spelling and grammar\. Register in person at the library\./,
        "Kids ages $1 to $2 practice reading and writing in Vietnamese and learn basic spelling and grammar.",
      );
    }
  }
  // SJPL keeps the booking invitation after all phone appointments fill.
  // https://sjpl.bibliocommons.com/events/6a1ddc8e4407827f8aa1e135
  if (next.source === "San Jose Public Library" && next.title === "Lawyers in the Library: Free Legal Advice by Phone"
      && ["full", "closed"].includes(next.registration) && typeof next.description === "string") {
    next.description = next.description.replace(
      "Use the online calendar to book an appointment. Provide a valid email address, phone number, and detailed question.",
      "The online booking form asks for a valid email address, phone number, and detailed question.",
    );
  }
  // The Thursday registration cutoff and the deadline to send documents
  // are separate. Keep the document instructions for booked participants.
  // https://sjpl.bibliocommons.com/v2/events/69cd48c08089f23c6765fcc4
  if (next.source === "San Jose Public Library" && next.title === "Job Interview Coaching for Adults & Teens"
      && next.registration === "closed" && typeof next.description === "string") {
    next.description = next.description
      .replace("Registration is required and closes the Thursday before the program.",
        "Registration closed the Thursday before the program.")
      .replace(/Please email documents to (\S+@\S+) by 5 PM on the Thursday before your Saturday session\./,
        "The deadline to email documents to $1 is 5 PM on the Thursday before the Saturday session.")
      .replace(" Registration Information: Please register using a valid email address. Double-check that your email address is correct before confirming your registration.", "");
  }
  // The library's booking panel closes signup at 12:00 AM Pacific on December 3.
  // The 5 PM deadline in the description is for sending documents after signup.
  // https://sjpl.bibliocommons.com/v2/events/69cd48c08089f23c6765fcc3
  if (next.id === "sjpl-69cd48c08089f23c6765fcc3" && next.date === "2026-12-05"
      && next.registrationClosesBy === "2026-12-03T08:00:00.000Z" && typeof next.description === "string") {
    next.description = next.description.replace(
      /\b(?:Registration is required and closes|You must register for this event and registration ends) the Thursday before the program\./i,
      "Registration is required. Signup closes at midnight at the start of Thursday, December 3.",
    );
  }
  // The December 12 robotics listing permits walk-ins when there are seats left.
  if (next.source === "San Jose Public Library" && next.id === "sjpl-6ac3c7f7ebad2200454330e1"
      && typeof next.description === "string"
      && next.description.includes("If seats are still available, students in grades 4–8 can walk in")) {
    next.description = next.description
      .replace(
        "Free. Registration is required. This series is taught in English only.",
        "Free. Register in advance to reserve a seat. This series is taught in English only.",
      )
      .replace(/Sábado, 12 de [Dd]iciembre de 2026 \| 3:00–4:30 p\.m\./g, "Sábado 12 de diciembre de 2026, de 3:00 a 4:30 p.m.")
      .replace(
        "Gratis. Es necesario registrarse. Esta serie será enseñada únicamente en inglés.",
        "Gratis. Inscríbase con antelación para reservar un lugar. Esta serie se imparte únicamente en inglés.",
      )
      .replace(
        "Miễn phí. Xin vui lòng ghi danh trước. Lớp học được chỉ dạy hoàn toàn bằng tiếng Anh.",
        "Miễn phí. Vui lòng ghi danh trước để giữ chỗ. Lớp học chỉ được dạy bằng tiếng Anh.",
      );
    // Remove the invitations to reserve without losing walk-in instructions.
    // https://sjpl.bibliocommons.com/v2/events/6ac3c7f7ebad2200454330e1
    if (next.registration === "closed") {
      next.description = next.description
        .replace("Register in advance to reserve a seat. ", "")
        .replace("Advance registration closes at 12 PM the day before class.", "Advance registration closed at noon the day before class.")
        .replace("Inscríbase con antelación para reservar un lugar. ", "")
        .replace("La inscripción cierra a las 12 p.m. el día antes de la clase.", "La inscripción cerró al mediodía del día anterior a la clase.")
        .replace("Vui lòng ghi danh trước để giữ chỗ. ", "")
        .replace(
          /(?:Thời hạn ghi danh kết thúc vào|Thời hạn ghi danh kết thúc vào) (\d+ giờ trưa) ngày trước khi lớp học bắt đầu\./,
          "Thời hạn ghi danh đã kết thúc lúc $1 ngày trước buổi học.",
        );
    }
  }
  // The library keeps the series signup instructions in the description
  // after the source's occurrence-level registration window has closed.
  if (next.source === "Palo Alto City Library" && next.title === "Learn English: Beyond the Basics"
      && next.registration === "closed" && typeof next.description === "string") {
    next.description = next.description.replace(
      /\bRegister once for the full \d+-week series and double-check your email address\. Registration closes in the \d+(?:st|nd|rd|th) week\./g,
      "Registration for this series is closed.",
    );
  }
  // This series' invitation to register can remain in the source after the session fills.
  if (next.source === "Santa Clara County Library" && next.title === "Tween Dungeons and Dragons"
      && next.registration === "full") {
    if (typeof next.attendanceNote === "string") {
      next.attendanceNote = next.attendanceNote.replace(
        /^We're sorry, this event is full\. Contact Librarian Charlie Roos to be added to a waitlist for future sessions: ([\w.+-]+@[\w.-]+\.\w+)\.(?=\s|$)/,
        "This event is full. To join a waitlist for future sessions, email librarian Charlie Roos at $1.",
      );
    }
    if (typeof next.description === "string") {
      next.description = next.description.replace(
        /^Please see contact information to receive information on registration and future Tween Dungeons and Dragons sessions\./,
        "See the event's contact information for details on future Tween Dungeons and Dragons sessions.",
      ).replace(
        /Join our quest for valor! Kids ages (\d+[-–]\d+) are invited to register for our Winter Session of Tween Dungeons and Dragons\. Our Winter Session is designed for players already familiar with the basics of the game\./,
        "The winter session is for kids ages $1 who already know the basics of the game.",
      ).replace(
        /The winter session is for kids ages (\d+)-(\d+) who already know the basics of the game\./,
        "The winter session is for kids ages $1–$2 who already know the basics of the game.",
      ).replace(
        /Don't know how to play\? Connect with us for our next Introduction to Dungeons and Dragons for Tweens Session starting in early (\d{4})\./,
        "New to the game? Ask the library about Introduction to Dungeons and Dragons for Tweens, which starts in early $1.",
      ).replace(
        /Our Winter Session meets every other week from (\d{1,2}:\d{2})[-–](\d{1,2}:\d{2}), for four meetings total\. We meet on the following dates: ([A-Z][a-z]+\.? \d{1,2}); ([A-Z][a-z]+\.? \d{1,2}); ([A-Z][a-z]+\.? \d{1,2}); ([A-Z][a-z]+\.? \d{1,2})\./,
        "The winter group meets every other week from $1 to $2. The four meeting dates are $3, $4, $5, and $6.",
      );
    }
    if (typeof next.blurb === "string") {
      next.blurb = next.blurb.replace(
        /^Play Dungeons and Dragons with other kids ages (\d+-\d+) in the library's Winter Session, with registration handled through the listed contact\.$/,
        "The library's winter Dungeons and Dragons session is for kids ages $1.",
      ).replace(
        /^Kids ages (\d+)[-–](\d+) can join a quest in the Winter Session of Tween Dungeons and Dragons, with registration handled through the library\.$/,
        "The library's winter Dungeons and Dragons session is for kids ages $1–$2.",
      );
    }
  }
  if (next.source === "San Jose Public Library" && next.title === "STEM Sundays: Earth, Sun, & Moon"
      && typeof next.description === "string") {
    next.description = next.description
      .replace(
        "Join us at the Alviso Branch Library where we will host special STEM-themed programs on the 1st & 3rd Sundays of each month. "
          + "For each STEM Sunday, we will feature a fun, hands-on activity to help learners develop their science, tech, engineering, or math skills and experience.",
        "Alviso Branch Library hosts STEM programs on the 1st and 3rd Sundays of each month. "
          + "Each session features a hands-on activity in science, technology, engineering, or math.",
      )
      .replace(
        "For more information on these programs, please check the website frequently for updates or call us at 408-808-3052.",
        "Check the library's website for updates or call 408-808-3052.",
      )
      .replace("On this day, we will be exploring the Earth, Sun & Moon.", "In this session, explore Earth, the Sun, and the Moon.")
      .replace(/Recommended for ages (\d+-\d+\+) and up\./, "Recommended for ages $1.")
      .replace(
        /In-person registration(?: is)? required\. (?:Participants can register for the program|Sign up at the information desk) (\d+) minutes (?:prior to the start of the program at the information desk|before the program)\./,
        (_match, minutes) => {
          const signup = `In-person registration opens at the information desk ${minutes} minutes before the program.`;
          return next.attendanceNote?.includes(signup)
            ? signup
            : `In-person registration is required. Sign up at the information desk ${minutes} minutes before the program.`;
        },
      );
  }
  if (next.source === "Santa Clara County Library" && next.venue === "Los Altos Library"
      && next.title === "Growing Readers: Help Your Aspiring Writer" && typeof next.description === "string") {
    next.description = next.description.replace(
      "A free workshop for parents and caregivers presented by the Santa Clara County Office of Education and The Reading Program of the Santa Clara County Library District. "
        + "Help your child gain confidence as a writer. Learn how to help your child write clearer sentences and develop their ideas. "
        + "No registration needed. For parents and caregivers with children in third grade and above.",
      "This free workshop is for parents and caregivers of children in third grade and above. "
        + "Learn how to help your child write clearer sentences, develop their ideas, and gain confidence as a writer. "
        + "The Santa Clara County Office of Education and The Reading Program of the Santa Clara County Library District present the workshop. "
        + "No registration is needed.",
    );
  }
  // San José Public Library uses the same application and grade guidance across Reading Partners branches.
  // See the Evergreen and Village Square listings: 6a7b5896a821f90037ed21c8 and 6a7b589eb204780029922cbe.
  if (next.source === "San Jose Public Library" && next.title === "Reading Partners One-on-One Reading Tutoring"
      && next.venue && next.registration === "required"
      && typeof next.description === "string"
      && next.description.includes("Free reading help is available for students in grades 1–3. The program is recommended for students in grades 2 and 3.")
      && next.description.includes("applications are reviewed")) {
    next.blurb = `Apply for free one-on-one reading tutoring at ${next.venue} for students in grades 1–3. The library recommends it for grades 2 and 3.`;
  }
  if (next.source === "San Jose Public Library" && next.title === "Drop In for Tinkercad 3D Printing"
      && typeof next.description === "string"
      && (next.description.includes("will be printed out for pickup later.") || next.description.includes(SJPL_TINKERCAD_PICKUP))
      && next.blurb === "Design a project in Tinkercad and watch it print on the library's 3D printer.") {
    next.blurb = "Design a project in Tinkercad and pick up your 3D print later.";
  }
  if (next.source === "Santa Clara County Library" && next.title === "Woodland Adult Book Discussion"
      && next.registration === "full" && typeof next.description === "string"
      && next.description.includes("We are full at this time, but you can email to be on a waiting list.")
      && next.blurb === "Join the monthly book club discussion of a contemporary fiction or non-fiction title at Woodland Library.") {
    next.blurb = "Woodland Library's monthly book club for contemporary fiction and nonfiction is full. Email the library to join the waitlist.";
  }
  // The club is a drop-in for children who already know how to play.
  // https://sccl.bibliocommons.com/events/69fa6349caf93436005a035e
  if (next.source === "Santa Clara County Library" && next.title === "Milpitas Children's Chess Club"
      && typeof next.description === "string"
      && next.description.includes("Attendees are expected to know the rules of chess and must be able to play independently.")
      && next.blurb === "Play chess and meet other young players in a relaxed drop-in setting for grades K-8.") {
    next.blurb = "Drop in for chess at Milpitas Library. Players in grades K–8 need to know the rules and be able to play on their own.";
  }
  if (next.source === "San Jose Public Library" && next.title === "Reading to Children"
      && typeof next.description === "string" && typeof next.blurb === "string"
      && (next.description.includes("They are also welcome to practice reading to our volunteer.")
        || next.description.includes("Children can listen to stories or practice reading aloud with our volunteer"))
      && (next.description.includes(SJPL_READING_DROP_IN)
        || next.description.includes("children may drop in to hear a story any time during the program."))) {
    next.blurb = next.blurb
      .replace(
        /^Bring your child to read one-on-one or in a small group with volunteer Janani\.$/,
        "Kids can drop in for a story with volunteer Janani or practice reading aloud, one-on-one or in a small group.",
      )
      .replace(
        /^(?:Read one-on-one or in small groups with adult volunteers to build reading confidence and a love of books|Bring your child to read one-on-one or in a small group with a volunteer reader)\.$/,
        "Kids can drop in to hear a story from a volunteer or practice reading aloud, one-on-one or in a small group.",
      )
      .replace(
        /^Bring your child to Alviso Library for one-on-one reading time with a volunteer\.$/,
        "Kids can drop in at Alviso Library to hear a story or practice reading aloud with a volunteer, one-on-one or in a small group.",
      );
  }
  // The Dec. 4 city newsletter printed a disputed 13-hour span for this session.
  if (next.source === "City Newsletter" && next.date === "2026-12-12"
      && next.url === "https://www.santaclaraca.gov/Home/Components/Calendar/Event/114648/"
      && typeof next.description === "string") {
    next.description = next.description
      .replace(
        /(?:^| )The listing gives the time as 10:30 AM\s*[-–—]\s*11:30 PM, so the end time is unclear\./,
        "",
      )
      .replace(
        "Bilingual Ukrainian and English storytime for children with stories, songs and rhymes, followed by stay-and-play time.",
        "At this storytime, children hear stories, songs and rhymes in Ukrainian and English. Stay-and-play time follows.",
      );
  }
  // Cached Reading with Pets copy can still name the room after fact-checking removed it.
  if (next.source === "City Newsletter" && next.title === "Reading with Pets at Central Park Library"
      && next.venue === "Central Park Library" && next.registration === "required"
      && next.description?.startsWith("Kids in grades K-5 can practice reading aloud to a quiet therapy pet.")
      && next.attendanceNote?.includes("Confirm the room when you reserve your time slot.")
      && typeof next.blurb === "string") {
    next.blurb = next.blurb.replace(
      /^Read aloud to a quiet therapy pet (?:if you have a kindergarten through fifth grader, with reserved time slots(?: in the Redwood Room)?|in a reserved time slot, for kids in grades K-5)\.$/,
      "Kids in kindergarten through fifth grade can read aloud to a quiet therapy pet. Reserve a time slot in advance.",
    );
  }
  // The series description lists every topic. Lead with the confirmed lesson for this occurrence.
  if (next.source === "San Jose Public Library" && next.date === "2026-11-28"
      && typeof next.description === "string" && next.description.includes(SJPL_EASY_TECH_VOICE_ASSISTANT_COPY)
      && next.blurb === "Learn new tech skills in an interactive group session led by Malhar, a local high school student who helps seniors with technology.") {
    next.blurb = "Practice using Siri or Google Assistant to check the weather, set timers, and make calls. Malhar, a local high school student, leads this group class for older adults.";
  }
  return next;
}
