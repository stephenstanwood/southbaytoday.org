// A full month-day-year date needs a closing comma when prose continues.
// Apply only to summaries/topics, keeping headings and structured dates exact.
const FULL_DATE_IN_PROSE = /\b((?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, \d{4})(?= [A-Za-z])/g;

// Hyphenate area modifiers only before building nouns. Measurements such as
// "1,360 square feet" and "1 square foot per resident" must stay unchanged.
const SQUARE_FOOT_MODIFIER = /\b(\d[\d,]*(?:\.\d+)?) square foot (?=(?:apartment|building|duplex|facility|home|house|office|warehouse)\b)/g;

function correctCivicSourceCopy(text, cityId) {
  // Mountain View's December 8 agenda item 205738 gives the wrong start year.
  // https://destinationhomesv.org/documents/2026/10/2026-2030-community-plan-to-end-homelessness.pdf/
  if (cityId === "mountain-view") {
    return text.replace(
      /\b(presentation on )(?:the )?2025[-–]2030 (?=Community Plan to End Homelessness\b)/gi,
      "$1the 2026–2030 ",
    ).replace(/\b2025[-–]2030 (?=Community Plan to End Homelessness\b)/gi, "2026–2030 ");
  }

  // Campbell Tech Park MMRP (September 22, 2026), MM TRANS-1, printed p. 6:
  // https://files.ceqanet.lci.ca.gov/310279-4/attachment/tOj7zYwWQUM8M0_NzkE-L6HSWqPEnD63mOmfrMIjFv19ogX-e1K6jaRB7AfALPtLxr5CrqKieBeqQzWj0
  // It names Parkway / East McGlincy Lane and also requires ramps, driveway
  // markings and access easements. Scope the two erroneous phrases to this city.
  return cityId === "campbell"
    ? text.replace("Campbell Technology Park homes: traffic fixes limited to crosswalks, no vehicle mitigation",
      "Campbell Technology Park housing plan includes pedestrian crossing upgrades")
      .replace("The only required mitigation is a mid-block crosswalk and an upgraded crossing on Campbell Technology Park and McGlinchey Lane.",
        "Required transportation measures include a mid-block crosswalk on Campbell Technology Parkway and another at East McGlincy Lane.")
    : text;
}

// These are compound modifiers only in the named civic phrases. Reuse them
// for headlines without applying prose-only date commas to a heading.
export function polishCivicModifiers(text, { cityId } = {}) {
  return typeof text === "string"
    ? correctCivicSourceCopy(text, cityId).replace(/\bbelow market rate (?=in-lieu fees?\b|ownership housing requirement\b)/g, "below-market-rate ")
      .replace(/\bsquare footage-based fee\b/g, "square-footage-based fee")
      .replace(/\bCity Council sponsored special event\b/g, "City Council-sponsored special event")
      .replace(/\bHistoric-listed home\b/g, "Home listed as historic")
      .replace(/\bHistoric-listed Washington Street lot\b/g, "Washington Street lot listed as historic")
      .replace(/^Planning Commission agenda: (\d[\d,]*)(?:-unit)? apartments at 400 Saratoga Avenue golf course$/,
        "Planning Commission agenda lists $1 apartments at the 400 Saratoga Avenue golf course")
      .replace("Neighbor appeal of Rita Court home addition on Planning Commission agenda",
        "Planning Commission agenda lists neighbor's appeal of Rita Court home addition")
      .replace("Nine townhomes proposed on Golden Oak Court single-family lot", "Nine townhomes proposed for a single-family lot on Golden Oak Court")
      .replace("543-apartment Moffett Park project with 187 affordable units on Humboldt Ct.",
        "543 apartments proposed on Humboldt Court in Moffett Park, including 187 affordable units")
      .replace("Cupertino council closed session listed two lawsuits against the city",
        "Cupertino council agenda lists closed session on two lawsuits against the city")
      .replace("Council closed session listed two lawsuits against Cupertino, including YIMBY suit",
        "Cupertino council agenda lists a closed session on two lawsuits against the city, including a YIMBY suit")
      .replace("Cupertino council closed session listed two lawsuits, including a YIMBY case",
        "Cupertino council agenda lists a closed session on two lawsuits, including a YIMBY case")
      .replace(/^Council agenda listed extending Axon body camera and Taser contract to (\d{4})$/,
        "Council agenda lists Axon body camera and Taser contract extension through $1")
      .replace("Cupertino council agenda listed ordinance on council pay",
        "Cupertino council agenda lists an ordinance on member pay")
      .replace("Keys School campus expansion with parking garage up for early review",
        "Board agenda listed early review of Keys School expansion and parking garage")
      .replace(/^Council agenda listed Park Boulevard property purchases, (?:one at|including) (\$[\d.]+ million)(?: parcel)?$/,
        "Council agenda listed Park Boulevard purchase agreements, one for $1")
      .replace("Proposal to create La Avenida Cultural District surfaces at Rules Committee",
        "Rules Committee agenda lists La Avenida Cultural District proposal")
      .replace("69-stall surface parking lot proposed on demolished site at 2740 Scott Boulevard",
        "69-stall surface parking lot proposed at 2740 Scott Boulevard")
      .replace("Rebuild and addition plus attached JADU permitted at 1145 Littlejohn Way",
        "Home rebuild, addition and attached junior accessory dwelling unit permitted at 1145 Littlejohn Way")
      .replace("Littlejohn Way home gets rebuild-and-addition permit plus a JADU permit",
        "Permits issued for Littlejohn Way home rebuild and addition, plus a junior accessory dwelling unit")
      .replace("Lattice Semiconductor office tenant improvement permitted on O'Nel Drive",
        "Permit issued for Lattice Semiconductor's office build-out on O'Nel Drive")
    : text;
}

export function polishCivicCopy(text, { cityId, meetingDateIso } = {}) {
  if (cityId === "campbell" && typeof text === "string") {
    text = text.replace("new business items including a new city attorney agreement",
      "new business items, including a new city attorney agreement")
      .replace(", having oaths of office administered, and ", ", administering oaths of office, and ")
      .replace(/^(The Campbell City Council's \w+ \d{1,2}, \d{4}, agenda) includes declaring the /,
        "$1 calls for declaring the ")
      .replace("It also lists final votes on local rules for housing demolition and replacement, building and fire codes, East Campbell Avenue plan lines, and rezoning 480 Chapman Drive, plus advisory board appointments and a review of certain fees charged to developers.",
        "It also lists final votes on local housing demolition and replacement rules, building and fire codes, East Campbell Avenue plan lines, and the rezoning of 480 Chapman Drive. Other items include advisory board appointments and a review of certain fees charged to developers.")
      .replace("These are items before the Council for consideration; the agenda does not record any outcomes.",
        "It does not record any decisions on these items.");
    if (meetingDateIso === "2026-12-15") {
      // Item 7.2 covers the annual fee disclosure.
      // Item 7.4 calls for re-adoption of the 2025 codes.
      // https://pub-campbell.escribemeetings.com/Meeting.aspx?Id=1f04de64-a608-4344-bf2e-f677614b88cf&Agenda=Agenda&lang=English
      text = text.replace("a review of certain fees charged to developers",
        "the city's annual disclosure report on development impact fees")
        .replace("Final vote to adopt the 2025 California building and fire codes",
          "Final vote to re-adopt the 2025 California building and fire codes")
        .replace(/^Final vote on a Replacement Housing and Demolition Control ordinance$/,
          "Final vote on the Replacement Housing and Demolition Control Ordinance");
    }
  }
  if (cityId === "saratoga" && typeof text === "string") {
    text = text.replace("accepting completion of the Village parking improvements",
      "accepting the Village parking improvements as complete")
      .replace(
        /includes school resource officer cost[- ]sharing, (?:yearly|annual) financial reports,? and 2027 City Council assignments\./,
        "includes annual financial reports, 2027 City Council assignments, and proposed agreements to share school resource officer costs.",
      )
      .replace("School resource officer: Under proposed agreements", "School resource officer costs: Under proposed agreements")
      .replace(
        "moving its January 20, 2027, regular meeting to Tuesday, January 19.",
        "moving its regular meeting from January 20, 2027, to Tuesday, January 19.",
      )
      .replace(/The agenda was posted (\w+ \d{1,2}, \d{4}); it is a list of items before the Council, not a record of what was decided\./,
        "The agenda was posted on $1. It does not record the Council's decisions.");
  }
  if (cityId === "los-gatos" && meetingDateIso === "2026-12-15" && typeof text === "string") {
    text = text.replace(
      "an extension to the Kennedy Road sidewalk and bike lane funding agreement",
      "an extension of the Kennedy Road sidewalk and bike lane funding agreement",
    ).replace(
      "A proposed extension to the Valley Transportation Authority funding agreement for the Kennedy Road Sidewalk and Class II Bike Lanes Project.",
      "A proposed extension of the Valley Transportation Authority funding agreement for the Kennedy Road Sidewalk and Class II Bike Lanes Project.",
    );
  }
  if (cityId === "san-jose" && typeof text === "string") {
    text = text.replace(
      /a (\d{1,2}:\d{2} [ap]\.m\.) closed session \(opening in Council Chambers, with a labor negotiations update, then moving to a conference room\) followed by a (\d{1,2}:\d{2} [ap]\.m\.) regular session at City Hall\./,
      "a $1 closed session. The council is scheduled to begin in Council Chambers with an update on labor negotiations, " +
        "then move to a conference room. The regular session is scheduled for $2 at City Hall.",
    )
      .replace(
        "at City Hall, with proposed land use changes, a Diridon-to-airport connector update and downtown office leasing incentives up for consideration.",
        "at City Hall. Items for consideration include proposed land use changes, an update on the Diridon-to-airport connector, and downtown office leasing incentives.",
      );
  }
  if (cityId === "santa-clara" && typeof text === "string") {
    // Dec. 15 agenda, items 3.B and 8: https://www.docketcity.com/ca/santa-clara/meeting/531312
    text = text.replaceAll("Levi’s Stadium", "Levi's Stadium")
      .replace(/\bthe 49ers stadium lease(?=[,.])/g, "the 49ers' stadium lease")
      .replace(/(totaling no more than \$[\d,]+) combined(?=; and water system rule updates)/, "$1")
      .replace("(park path repairs, library design contracts, water rules)", "(park path repairs, library design contracts, and water rules)")
      .replace("The agenda includes proposed moratoriums on detention centers and data centers, an amendment to the 49ers stadium lease deadline, and several contracts and updates for city projects.",
        "The council was asked to consider a temporary moratorium on detention centers. Mayor Hardy requested a future discussion of a 45-day moratorium on new data center development. The agenda also listed a proposed change to a 49ers stadium lease deadline and several city contracts.");
    if (meetingDateIso === "2026-12-15" || text.includes("December 15, 2026")) {
      // Santa Clara's agenda, items 5 and 6, limits both proposals' scope.
      // https://cities-index.com/santa_clara/2026-12-15-city-council-and-authorities-concurrent/agenda.html
      text = text.replace(
        /(?:library design (?:and |contracts, )park pathway contracts, and|contracts for library design and park pathways, as well as) an update on public works funded by Measure I\./,
        "library design contracts, a pathway rehabilitation contract for Mission City Memorial Park, and an update on public works funded by Measure I.",
      ).replace(/an emergency temporary pause on detention centers|a temporary pause on detention centers under an emergency ordinance/,
        "an emergency ordinance to pause new or expanded detention and custodial facilities")
        .replace("The City Council is set to consider adopting an emergency ordinance that would place a temporary pause on new or expanded detention and custodial facilities in Santa Clara.",
          "The agenda lists an emergency ordinance to temporarily pause new or expanded detention and custodial facilities in Santa Clara.")
        .replace("consider a temporary moratorium on detention centers.", "consider a temporary pause on new or expanded detention and custodial facilities.")
        .replace("a temporary moratorium, or pause, on detention centers in Santa Clara", "a temporary pause on new or expanded detention and custodial facilities in Santa Clara")
        .replace(/non-NFL season operations|stadium operations for non-NFL events/, "stadium operations during the non-NFL event season")
        .replace(
          "Items up for consideration include an emergency ordinance to pause new or expanded detention and custodial facilities, a possible future discussion of a pause on new data centers, and more time for a key stadium lease decision.",
          "The agenda includes an emergency ordinance to pause new or expanded detention and custodial facilities and a proposed extension of a stadium lease deadline. It also lists a request to discuss a possible pause on new data centers at a future meeting.",
        )
        .replace("with participation in person in the City Hall Council Chambers or remotely by Zoom",
          "with options to participate in the Council Chambers at City Hall or by Zoom")
        .replace("and proposals on detention center and data center moratoriums and the 49ers' stadium lease.",
        "a proposed temporary pause on new or expanded detention and custodial facilities, and a proposed amendment to the 49ers' stadium lease. Mayor Hardy asked for a future discussion of a possible moratorium on new data center development.");
    }
  }
  if (cityId === "cupertino" && typeof text === "string") {
    // Amended meeting notice, https://www.docketcity.com/ca/cupertino/meeting/531347
    text = text.replace("December 15, 2026, with a 6:45 start listed for the televised session at Cupertino Community Hall.",
      "December 15, 2026, with a 6:45 PM start listed for the televised session at Cupertino Community Hall.")
      .replace("uses SB 330 and State Density Bonus law", "uses SB 330 and the State Density Bonus Law")
      .replace(/^The Cupertino City Council's amended regular meeting is scheduled for (December 15, 2026), with a (\d{1,2}:\d{2} PM) start listed for the televised session at Cupertino Community Hall\./,
        "The amended agenda for the Cupertino City Council's $1, regular meeting lists a $2 start for the televised session at Cupertino Community Hall.")
      .replace(/^The Cupertino City Council has an amended regular meeting scheduled for (\w+ \d{1,2}, \d{4}), with a (\d{1,2}:\d{2}(?: [AP]M)?) start listed on the agenda\./,
        "The amended agenda for the Cupertino City Council's $1, regular meeting lists a $2 start.")
      .replace(
        /^The Cupertino City Council's amended agenda for (\w+ \d{1,2}, \d{4}), schedules a regular meeting at (\d{1,2}:\d{2} [ap]\.m\.) at (Community Hall, \d+ Torre Avenue), with options to watch on TV or online and to comment by Zoom or phone \(Zoom requires advance registration\)\./,
        "The amended agenda sets the Cupertino City Council's regular meeting for $1, at $2 in $3. " +
          "People can watch on TV or online and comment by phone or on Zoom. Zoom comments require advance registration.",
      )
      .replace("December 15, 2026, regular meeting lists a 6:45 start.",
        "December 15, 2026, regular meeting lists a 6:45 PM start.")
      .replace("televised session at Cupertino Community Hall. The published agenda lists a Consent Calendar of",
        "televised session at Cupertino Community Hall. It includes a consent calendar of")
      .replace("Emailed comments to publiccomment@cupertino.gov", "Comments emailed to publiccomment@cupertino.gov")
      .replace(
        /Comments emailed to publiccomment@cupertino\.gov must arrive by (\d{1,2}:\d{2} [ap]\.m\.) that day to be forwarded to the Council before the meeting\./,
        "To have comments forwarded to the council before the meeting, email them to publiccomment@cupertino.gov by $1 that day.",
      )
      .replace(/The agenda was amended on (\d{1,2}\/\d{1,2}\/\d{4}) to add attachments and an additional item\./,
        "The $1 amendment added attachments and one item.");
  }
  if (cityId === "mountain-view" && typeof text === "string") {
    text = text.replace(/\b(It includes|The agenda lists) a student STEM recognition,/,
      "$1 recognition of students for their achievements in STEM,")
      .replace(
        /^The Mountain View City Council and the Shoreline Regional Park Community have a joint special meeting on (\w+ \d{1,2}, \d{4}), scheduled to start at (\d{1,2}:\d{2} [ap]\.m\.)/,
        "A joint special meeting of the Mountain View City Council and the Shoreline Regional Park Community was scheduled for $1, at $2",
      )
      .replace("changes to all-electric construction zoning rules", "changes to zoning rules for all-electric construction");
  }
  if (cityId === "los-altos" && typeof text === "string") {
    text = text.replace("new Councilmembers", "new councilmembers")
      .replace(/^(The \w+ \d{1,2}, \d{4}, Los Altos City Council agenda) includes certifying the /,
        "$1 calls for certifying the ")
      .replace("nominations and election of Mayor and Vice Mayor", "nominations and election of a mayor and vice mayor")
      .replace("a sewer system management plan update and endorsement of a countywide plan to end homelessness.",
        "a sewer system management plan update, and an endorsement of a countywide plan to end homelessness.")
      .replace(/Freyer & Laureta, Inc\. for the FY(?=\d)/, "Freyer & Laureta, Inc., for the FY ")
      .replace(/Freyer & Laureta, Inc\. to design the FY(?=\d)/, "Freyer & Laureta, Inc., to design the FY ")
      .replace(/Also up for consideration are (?=a \$[\d,]+ design contract to replace damaged sewer pipes)/,
        "The agenda also lists ");
    if (meetingDateIso === "2026-12-08") {
      // The city's account of item 10 identifies Larry Lang's at-large seat.
      // https://www.losaltosca.gov/811/Los-Altos-Council-Vacancy
      // https://www.losaltosca.gov/ArchiveCenter/ViewFile/Item/2054
      text = text.replace(
        /resignation(?: with no further action proposed|\. The agenda proposes no further action on the resignation|\. The council was (?:also )?scheduled to consider how to fill the vacant seat)\./,
        "resignation. The council was scheduled to consider how to fill Larry Lang's former at-large seat after he moved to the District 4 seat.",
      ).replace("a $205,138 design contract for a replacement project", "a $205,138 design contract to replace damaged sewer pipes");
    }
  }
  if (cityId === "milpitas" && typeof text === "string") {
    text = text.replace("covers a mix of routine business and contract and financial items for consideration.",
      "covers routine business, contracts, and financial matters.")
      .replace("The Council is also set to consider the Mayor's picks for city commissions",
        "The council is also set to consider the mayor's recommended appointments to city commissions");
  }
  // Palo Alto staff report 2611-7077, item 18. WQ-14002 is the funding
  // project. The existing offices would house staff from the treatment plant.
  // https://cities-index.com/palo_alto/2026-12-14-city-council/attachment-item-18-staff-report-fe7fc993-789c-4fb4-8e46-d5198f181e0b.html
  if (cityId === "palo-alto" && typeof text === "string"
      && text.startsWith("The December 14, 2026, Palo Alto City Council agenda")) {
    text = text.replace("property purchase for a new wastewater treatment lab building",
      "purchase of an office building for wastewater treatment plant staff")
      .replace("a long run of contracts, budget and financial reports, and two larger discussion items: a review of",
        "a series of contracts, and reports on the budget and city finances. The two main discussion items are a review of");
  }
  if (cityId === "palo-alto" && typeof text === "string") {
    text = text.replace("Larger items include buying a property on Embarcadero Road, a review of",
      "Larger items include the purchase of a property on Embarcadero Road, a review of")
      .replace(", and proclamations recognize Hung Nguyen on his retirement and the Palo Alto Youth Climate Advisory Board.",
        ". The agenda also lists proclamations honoring Hung Nguyen on his retirement and recognizing the Palo Alto Youth Climate Advisory Board.");
  }
  if (cityId === "palo-alto" && typeof text === "string" && /\b531 Stanford\b/.test(text) && /\bparcel\b/.test(text)) {
    text = text.replace("with a private road, in an RM-30 (TOD) multifamily zone.",
      "with a private road. The parcel is in an RM-30 (TOD) multifamily zone.")
      .replace("with a private road, in a multifamily residential zone (RM-30 with transit-oriented development overlay). The agenda lists it as exempt from environmental review",
        "with a private road. The parcel is in a multifamily residential zone (RM-30 with a transit-oriented development overlay). The agenda lists the proposed subdivision as exempt from environmental review");
  }
  return typeof text === "string"
    ? polishCivicModifiers(text, { cityId }).replace(FULL_DATE_IN_PROSE, "$1,").replace(SQUARE_FOOT_MODIFIER, "$1-square-foot ")
      .replace(/\b(a (?:new )?)Mayor and Vice Mayor\b/g, "$1mayor and vice mayor")
      .replace("a new Vice Mayor", "a new vice mayor")
      .replace(/\s+No start time appears in the excerpt\.$/, "")
      .replace(/\s+The agenda text does not say what alternatives would be allowed\.$/, "")
      .replace("annexation of a new zone (Vineyard One, Zone 53) into the Landscaping and Lighting Assessment District LLA-1 for FY 27-28",
        "preliminary steps to annex Vineyard One (Zone 53) into Landscaping and Lighting Assessment District LLA-1 for FY 2027–28")
      .replace("and public hearings on housing, a golf course apartment project, and the year-end budget.",
        "the year-end budget report, and hearings on an apartment project at a golf course and a townhome subdivision.")
      .replace("extend the term through March 31, 2032, raise the maximum compensation and approve related budget amendments.",
        "extend the term through March 31, 2032, and raise the spending cap. The agenda also listed related budget amendments for approval.")
      .replace(/\bA Oct\. (?=\d{1,2}\b)/g, "An Oct. ")
      .replace("The agenda was for reviewing the draft December 1 council agenda.",
        "The committee was scheduled to review the draft December 1 City Council agenda.")
      .replace(/^Mountain View's November 17 joint special meeting with the Shoreline Regional Park Community listed\b/,
        "The agenda for $&")
      .replace("A permit was issued for a tenant improvement to an existing office building at 2115 O'Nel Drive, listed under Lattice Semiconductor Corp.",
        "A permit listed under Lattice Semiconductor Corp. covers a tenant improvement to an existing office building at 2115 O'Nel Drive.")
      .replace(/A permit was issued for an office tenant improvement for Lattice Semiconductor Corp at 2115 O'Nel Drive, with a permit valuation of (\$[\d,]+)\. It is an interior build-out of an existing building\./,
        "A permit covers Lattice Semiconductor Corp.'s interior office build-out in an existing building at 2115 O'Nel Drive. The permit lists a valuation of $1.")
      .replace(/A permit was issued for an air handling unit \(AHU\) replacement at Medical Office Building 1 at 276 International Circle, a medical\/dental clinic use\. The tenant improvement carries a permit valuation of (\$[\d,]+(?:\.\d{2})?)\./,
        "A permit covers replacement of an air-handling unit (AHU) in Medical Office Building 1 at 276 International Circle. The permit lists the building's use as a medical/dental clinic and values the work at $1.")
      .replace(/A building permit was issued for an interior tenant improvement to an office building at 321 Park Avenue, listed as Adobe's\. The permit valuation is (\$[\d,]+(?:\.\d{2})?)\./,
        "A building permit covers interior tenant improvements at 321 Park Avenue. It identifies the office building as Adobe's and lists a valuation of $1 for the work.")
      .replace("and a narrower landscape strip, and an aboveground transformer between the street and the building.",
        "and a narrower landscape strip. The proposal includes an aboveground transformer between the street and the building.")
      .replace(/\bwith up to (\d+(?:\.\d+)?%) for construction contingency(?=\.|$)/g, "with a construction contingency of up to $1")
      .replace(/\bplus up to (\d+(?:\.\d+)?%) construction contingency(?=[.),]|$)/g, "plus a construction contingency of up to $1")
      .replace("audio visual repair and maintenance", "audiovisual repair and maintenance")
      .replace("A separate resolution, joint with the Housing Authority, would approve",
        "A separate joint resolution with the Housing Authority would approve")
      .replace("Hangul Day/Korean National Foundation Day", "Hangul Day / Korean National Foundation Day")
      .replace("take part: in-person, online, and written public comment", "take part: in person, online, and through written public comment")
      .replace("The source for the November 2, 2026, Campbell City Council meeting is a video transcript, so this describes what the transcript shows was before the Council.",
        "A video transcript shows what was before the Campbell City Council at its November 2, 2026, meeting.")
      .replace("increase fence/wall height", "increase fence and wall height")
      .replace("as a 'builder's remedy' project", "as a \"builder's remedy\" project")
      .replace("state 'builder's remedy' law", "state \"builder's remedy\" law")
      .replace(/(\bchanges to Council Policy \d+, on how items get added to council agendas, which) was deferred\b/g, "$1 were deferred")
      .replace("The commission was asked to recommend approval to the City Council, tentatively set for December 1, 2026.",
        "The commission was asked to recommend approval to the City Council. The council was tentatively scheduled to take up the request on December 1, 2026.")
      .replace("for a 251-unit residential development at 10333 N. Wolfe Road, applicant Eden Housing.",
        "for Eden Housing's proposed 251-unit residential development at 10333 N. Wolfe Road.")
      .replace("along the western and part of the southern property lines.",
        "along the western property line and part of the southern property line.")
      .replace("E. Homestead Road It would replace", "E. Homestead Road. It would replace")
      .replace("The Planning Commission's November 23 agenda listed, as continued from November 9, a proposal to replace",
        "The Planning Commission's November 23 agenda listed a proposal carried over from November 9 to replace")
      .replace("Primrose School childcare and preschool for", "Primrose School child care and preschool center for")
      .replace("The November 23 Planning Commission agenda listed, as continued from November 9, a proposal to demolish a vacant commercial building at 855 E. Homestead Road and build a 16,000-square-foot, two-story childcare and preschool for up to 192 children.",
        "The November 23 Planning Commission agenda listed a proposal carried over from November 9. It calls for demolishing a vacant commercial building at 855 E. Homestead Road and building a 16,000-square-foot, two-story child care and preschool center for up to 192 children.")
      .replace("The November 17 City Council agenda listed an action to defer consideration of a vesting tentative subdivision map and development agreement for a 590-unit residential project with 15,000 square feet of commercial mixed-use space at 2610 El Camino Real.",
        "The November 17 City Council agenda listed an item to postpone consideration of a vesting tentative subdivision map and development agreement for a mixed-use project at 2610 El Camino Real. It includes 590 homes and 15,000 square feet of commercial space.")
      .replace("is zoned medium density residential (R-3), and the project would be subdivided into three lots including a common lot.",
        "is zoned medium-density residential (R-3). The proposal would divide the site into three lots, including a common lot.")
      .replace("on a General Plan amendment and rezone for a", "on a General Plan amendment and rezoning for a")
      .replace("and dedicate land for a public park, and an EIR was prepared and circulated for public review.",
        "and dedicate land for a public park. An environmental impact report was prepared and circulated for public review.")
      .replace("Staff said the project would add about 1,368 net daily trips, new crosswalks near Campbell Technology Parkway and McGlincy Lane are required, and a separate city restriping project at Camden and White Oaks was discussed.",
        "Staff said the project would add about 1,368 net daily trips and require new crosswalks near Campbell Technology Parkway and McGlincy Lane. Discussion also covered a separate city restriping project at Camden and White Oaks.")
      .replace("one councilmember said she supported it but wants the program's effectiveness reviewed more closely.",
        "one councilmember said she supported it but wanted the program's effectiveness reviewed more closely.")
      .replace("Announcements: Election Day was the next day (Nov. 3; polls open 7 a.m.–8 p.m., mailed ballots must be postmarked by Nov. 3), the city has openings on boards and commissions, and a Veterans Day ceremony is set for Nov. 11 at 9 a.m. on the Orchard City Green.",
        "Announcements covered Election Day on Nov. 3, openings on city boards and commissions, and a Veterans Day ceremony scheduled for Nov. 11 at 9 a.m. on the Orchard City Green. Poll hours were 7 a.m. to 8 p.m., and mailed ballots needed a Nov. 3 postmark.")
      .replace("any further work it wants done on a potential annexation", "any further work it wanted done on a potential annexation")
      .replace("Saratoga Village economic vitality update, including ideas gathered through community engagement, with Council invited to give staff additional direction; also on the agenda was a ceremonial recognition of",
        "The agenda included a Saratoga Village economic vitality update with ideas from community engagement and an invitation for the Council to give staff additional direction. It also listed ceremonial recognition of")
      // Item ROGC 26-395 of the November 18 committee agenda uses the
      // November 24 date for the City Council agenda under review.
      .replace(/(?:It listed the November 24, 2026, final agenda as cancell?ed and the|The November 24, 2026, final agenda was listed as cancell?ed; the) (December 1, 2026, draft agenda)(?: was listed)? for review/g,
        (original, draftAgenda) => cityId === "san-jose"
          ? `The agenda listed the committee's review of the November 24, 2026, City Council agenda as canceled. It also listed the ${draftAgenda} for review`
          : original)
      .replace(/(?:The November 24, 2026, final agenda (?:item|review) was marked|The November 24, 2026, final agenda was listed as|The agenda (?:showed|marked) the November 24, 2026, final agenda review as|It listed the November 24, 2026, final agenda as) cancell?ed\b/g,
        (original) => cityId === "san-jose"
          ? "The agenda listed the committee's review of the November 24, 2026, City Council agenda as canceled"
          : original)
      .replace(/setting ["']time certain["'] slots for specific items/g, "scheduling specific items at set times")
      .replace("The agenda listed a joint session of San José's Rules and Open Government Committee and the Committee of the Whole, which sets what the City Council will take up at upcoming meetings.",
        "The agenda listed a joint session of San José's Rules and Open Government Committee and the Committee of the Whole to plan what the City Council would take up at upcoming meetings.")
      // The memo for San José item ROGC 26-401 lists Mahan as mayor.
      // https://sanjose.legistar.com/LegislationDetail.aspx?GUID=FB19D4A3-98DC-4079-885F-6304FD5A573B&ID=8319511
      .replace(/(La Avenida Cultural District[^.!?]*?)Councilmembers Ortiz, Mahan, Campos, Tordillos, and Candelas/g, (original, prefix) =>
        cityId === "san-jose"
          ? `${prefix}Mayor Mahan and Councilmembers Ortiz, Campos, Tordillos, and Candelas`
          : original)
      .replace("It asks city staff to draft a resolution establishing a cultural district along Alum Rock Avenue",
        "The proposal asks city staff to draft a resolution establishing a cultural district along Alum Rock Avenue")
      .replace(/ It also listed an agreement with a vendor whose name is cut off in the excerpt\./g,
        (original) => cityId === "los-gatos" ? "" : original)
      .replace("Also listed were several council-sponsored community events seeking approval to spend city funds and accept donations, and a proposal to establish the La Avenida Cultural District.",
        "The agenda also listed a proposal to establish the La Avenida Cultural District and requests to spend city funds and accept donations for several council-sponsored community events.")
      .replace(
        /\bItems also include certifying (?=the [A-Z][a-z]+ \d{1,2} election results, city pay updates, and agreements for trails, streets, and the Shoreline golf course\.$)/,
        "Other items include certification of ",
      )
      .replace("to irrigate nonfunctional turfgrass, and updating the recycled water service area",
        "to irrigate nonfunctional turfgrass and updating the recycled water service area")
      .replace("and considering an RV permit parking program on Caribbean Drive along with studying a safe parking pilot",
        "considering an RV permit parking program on Caribbean Drive, and studying a safe parking pilot")
      .replace("increasing the City Attorney salary range.", "increasing the City Attorney's salary range.")
      .replace("a public hearing on a recommendation for a General Plan amendment and rezone at 400 Saratoga Avenue.",
        "a public hearing on whether to recommend amending the General Plan and rezoning 400 Saratoga Avenue.")
      .replace("The proposal would build a five-story, 316-unit apartment building, reconfigure the existing nine-hole golf course, and dedicate land for a public park.",
        "The proposal calls for constructing a five-story, 316-unit apartment building, reconfiguring the existing nine-hole golf course, and dedicating land for a public park.")
      .replace("The project would also reconfigure the existing nine-hole golf course and dedicate land for a public park, and an Environmental Impact Report was prepared for it.",
        "The project would also reconfigure the existing nine-hole golf course and dedicate land for a public park. An Environmental Impact Report was prepared for the project.")
      .replace(/of a ([\d,]+)-square-foot first-floor and ([\d,]+)-square-foot second-floor addition to a single-story home at (\d+ Rita Court), on a ([\d,]+)-square-foot lot\./g,
        "of an addition at $3. The proposal calls for adding $1 square feet on the first floor and $2 square feet on a new second floor. The existing single-story home sits on a $4-square-foot lot.")
      .replace(/It also (?:covered|listed) architectural review to (?:demolish the existing vacant structures completely,|completely demolish the existing vacant structures) and a minor use permit for offsite parking\./g,
        "It also listed an architectural review to allow complete demolition of the existing vacant structures and a minor use permit for off-site parking.")
      .replace("listed action on a vesting tentative subdivision map for condominium purposes. It covers",
        "listed consideration of a vesting tentative subdivision map for condominiums. The map covers")
      .replace(/The feed lists 2 permits at 1145 Littlejohn Way: a single-family rebuild and addition \(permit valuation (\$[\d,]+), issued (?:Nov\. 24|2026-11-24)\) and an attached JADU \(permit valuation (\$[\d,]+), issued (?:Nov\. 25|2026-11-25)\)\./,
        "The feed lists two permits at 1145 Littlejohn Way. The Nov. 24 permit covers a single-family home rebuild and addition at a declared valuation of $1. The Nov. 25 permit covers an attached junior accessory dwelling unit at a declared valuation of $2.")
      .replace(" A rebuild paired with an added junior accessory unit on the same lot is the kind of combination a neighbor might notice.", "")
      .replace("It also listed updates to Council Policy 030, on adding an item to the agenda, which had been deferred from June 1.",
        "It also listed updates to Council Policy 030, which governs how items are added to the agenda. Consideration of those updates had been deferred from June 1.")
      .replace("a 590-unit residential and 15,000 square-foot commercial mixed-use project at 2610 El Camino Real, which falls under SB 330.",
        "a mixed-use project at 2610 El Camino Real with 590 residential units and 15,000 square feet of commercial space. The project falls under SB 330.")
      .replace("a 590-unit residential and 15,000-square-foot commercial mixed-use project at 2610 El Camino Real",
        "a mixed-use project at 2610 El Camino Real with 590 residential units and 15,000 square feet of commercial space")
      .replace("an affordable housing proposal request for 340 Portage Avenue", "a request for affordable housing proposals at 340 Portage Avenue")
      .replace("The agenda listed authorizing a Request for Proposals and a local funding contribution",
        "The agenda listed a proposal to authorize a request for proposals and a local funding contribution")
      .replace("a request to release a Request for Proposals and provide local funding",
        "a proposal to issue a request for proposals and provide local funding")
      .replace("listed several resolutions honoring longtime city staff, including the retirement of Chief Gary Berg after ",
        "listed several resolutions honoring longtime city staff, including one recognizing Chief Gary Berg's retirement after ")
      .replace("two-story childcare and preschool at 855 E. Homestead Road", "two-story childcare and preschool facility at 855 E. Homestead Road")
      .replace("A hearing continued from November 9 was listed on the November 23 Planning Commission agenda for a 16,000-square-foot, two-story childcare and preschool facility at 855 E. Homestead Road.",
        "The November 23 Planning Commission agenda listed a hearing, continued from November 9, on a proposed 16,000-square-foot, two-story childcare and preschool facility at 855 E. Homestead Road.")
      .replace("a contract for designing a replacement of the Community Center pool.",
        "a contract to design a replacement for the Community Center pool.")
      .replace(/recognition of retiring City Attorney William Seligmann after (\d+ years)(?=,)/,
        "recognition of retiring City Attorney William Seligmann for $1 of service")
      .replace(/\(meeting minutes, bills totaling (\$[\d,.]+), financial reports\)/,
        "(meeting minutes, bills totaling $1, and financial reports)")
      .replace("Public hearings are scheduled on rezoning a single-family home at 480 Chapman Drive, extending an interim ordinance on detention facilities, a street plan lines map for East Campbell Avenue,",
        "Public hearings are scheduled on a rezoning for a single-family home at 480 Chapman Drive, an extension of the interim ordinance on detention facilities, the East Campbell Avenue Plan Lines Map,")
      .replace("an urgency ordinance to set a temporary moratorium on approving applications for, and the establishment or operation of, detention or custodial detention facilities and custodial processing facilities.",
        "an urgency ordinance for a temporary moratorium on approving applications for detention facilities, custodial detention facilities, or custodial processing facilities. The moratorium would also cover establishing or operating those facilities.")
      .replace("design of the Community Center Pool Replacement Project, and to authorize the City Manager",
        "design of the Community Center Pool Replacement Project and to authorize the City Manager")
      .replace(/The agenda listed for (the [^.]+ City Council meeting|the [^.]+ City Council's [^.]+ meeting) includes ([^.]+)\. It also lists /g,
        "The agenda for $1 listed $2. It also listed ")
      .replace(/The agenda included a public comment period for non-agenda topics, with speakers allowed up to (\d+|three) minutes, once, on any number of topics\./g,
        "The agenda included a public comment period for topics outside the agenda. Each speaker could comment once for up to $1 minutes and could cover any number of topics.")
      .replace("The agenda said the public can join by registering for the Zoom webinar, raising a hand on Zoom or dialing *9 by phone to speak, and generally get two minutes per speaker (double for speakers using a translator).",
        "The agenda asked the public to register to join the Zoom webinar. To speak, remote participants could raise their hand in Zoom or press *9 by phone. Speakers generally had two minutes, or twice that if they used a translator.")
      .replace("Comments can also be emailed to wilson.tam@sanjoseca.gov.",
        "The agenda directed people to email written comments to wilson.tam@sanjoseca.gov before or during the meeting.")
      .replace("change its North Ventura area plan designation, to match the adjacent 2951 El Camino Real parcel and add it as a housing inventory site.",
        "change its North Ventura area plan designation to match the adjacent parcel at 2951 El Camino Real and add the Olive Avenue parcel as a housing inventory site.")
      .replace("medium-density mixed use and change its North Ventura area plan designation to match the adjacent parcel at 2951 El Camino Real and add the Olive Avenue parcel as a housing inventory site.",
        "medium-density mixed use, change its North Ventura area plan designation to match the zoning of the adjacent parcel at 2951 El Camino Real, and add the Olive Avenue parcel as a housing inventory site.")
      .replace("medium-density mixed use, change its North Ventura area plan designation to match the zoning of the adjacent parcel at 2951 El Camino Real, and add the Olive Avenue parcel as a housing inventory site.",
        "medium-density mixed use and change its North Ventura Coordinated Area Plan designation to match the zoning of the adjacent parcel at 2951 El Camino Real. The changes would support city staff's determination to add the property to the housing inventory.")
      .replace(
        /(\b(?:plan|proposal) includes new buildings, a parking garage, and) a lot merger with (3945 El Camino Real), on land zoned /,
        "$1 a merger with the lot at $2. The land is zoned ",
      )
      // Keep the original phrasing correction for callers without Around Town source metadata.
      .replace(
        "a merger with the lot at 3945 El Camino Real. The land is zoned Service Commercial (CS) and High-Density Multiple-Family Residential (RM-40).",
        "a merger with the lot at 3945 El Camino Real. The staff report identifies split zoning on that parcel, with Service Commercial (CS) and medium-density multifamily residential (RM-30).",
      )
      .replace(
        "Coordinated Area Plan. The item was listed as exempt from CEQA.",
        "Coordinated Area Plan. The item was listed as exempt from the California Environmental Quality Act.",
      )
      .replace(
        /(The Dec\. \d{1,2} council agenda) has the council adopting a resolution to accept certification of the (November \d{1,2}, \d{4},) election, recognizing outgoing Mayor Rob Moore, and electing a mayor and vice mayor\. The council will choose who leads it going forward\./,
        "$1 lists a resolution to accept certification of the $2 election, recognition of outgoing Mayor Rob Moore, and the election of a mayor and vice mayor.",
      )
      .replace(
        /The City Council's November 30 agenda listed approval of purchase agreements for 3525 Park Boulevard at (\$[\d,]+) and for the neighboring property at 3543 Park Boulevard\./,
        "The City Council's November 30 agenda listed two purchase agreements for approval. " +
          "One covered 3525 Park Boulevard at $1. The other covered the neighboring property at 3543 Park Boulevard.",
      )
      .replace(
        /The November 30 City Council agenda listed approval of purchase agreements for 3525 Park Boulevard at (\$[\d,]+) and for 3543 Park Boulevard\. The agenda is the only record supplied, so the outcome isn't confirmed\./,
        "The November 30 City Council agenda listed two purchase agreements for approval. " +
          "One covered 3525 Park Boulevard at $1. The other covered 3543 Park Boulevard. " +
          "The agenda doesn't say whether the council approved either agreement.",
      )
      .replace(
        /listed approval of purchase agreements for 3525 Park Boulevard at (\$[\d,]+) and for 3543 Park Boulevard\. The agenda text supplied does not show the price of the second parcel\./,
        "listed two purchase agreements for approval. One covered 3525 Park Boulevard at $1. " +
          "The other covered 3543 Park Boulevard. The available agenda text gives no price for the second parcel.",
      )
      .replace(
        /The November 30 City Council agenda listed approval of purchase agreements for two Park Boulevard properties\. 3525 Park Boulevard was priced at (\$[\d,]+), and 3543 Park Boulevard was also on the list\./,
        "Two Park Boulevard purchase agreements were up for approval on the November 30 City Council agenda. One covered 3525 Park Boulevard at $1. The other covered 3543 Park Boulevard.",
      )
      .replace(
        /The November 30 City Council agenda listed approval of purchase agreements for two Park Boulevard properties\. One is 3525 Park Boulevard \(APN ([\d-]+)\) at (\$[\d,]+)\. The other is 3543 Park Boulevard\./,
        "Two Park Boulevard purchase agreements were up for approval on the November 30 City Council agenda. One covered 3525 Park Boulevard (parcel $1) at $2. The other covered 3543 Park Boulevard.",
      )
      .replace(
        "The closed session portion of the agenda listed potential litigation regarding 156 North California Avenue, with the city as defendant.",
        "The agenda also listed a closed session on potential litigation involving 156 North California Avenue, with the city as defendant.",
      )
      .replace("a proposed ban on using city-owned property as staging areas for civil immigration enforcement",
        "a proposed ban on staging civil immigration enforcement on city-owned property")
      .replace("closed-session discussions of potential litigation and a proclamation for Dementia Awareness Month",
        "a proclamation for Dementia Awareness Month and closed-session discussions of potential litigation")
    : text;
}

export function polishAroundTownItem(item) {
  // The amended agenda confirms the body and the December 8 business.
  if (item.cityId === "los-gatos" && item.date === "2026-12-08" && item.sourceRecordId === "12"
      && (item.sourceUrl === "https://mccmeetings.blob.core.usgovcloudapi.net/losgatos-pubu/MEET-Packet-2e9e7bfefb53479ba182a6df306eb0d3.pdf"
        || item.sourceUrl === "https://www.losgatosca.gov/m/newsflash/home/detail/3046")) {
    return {
      ...item,
      headline: "Dec. 8 agenda listed Los Gatos council reorganization",
      summary: "The Dec. 8 special meeting agenda called for accepting the certified Nov. 3 election results, recognizing Mayor Rob Moore and two outgoing councilmembers, and electing a mayor and vice mayor.",
      meetingBody: "Town Council",
      sourceUrl: "https://mccmeetings.blob.core.usgovcloudapi.net/losgatos-pubu/MEET-Packet-2e9e7bfefb53479ba182a6df306eb0d3.pdf",
    };
  }

  const options = { cityId: item.cityId };
  let headline = polishCivicModifiers(item.headline, options);
  let summary = item.summary;

  if (item.cityId === "los-gatos" && item.source === "council") {
    // Item 8 of the December 15 agenda extends the term of a funding agreement.
    // https://mccmeetings.blob.core.usgovcloudapi.net/losgatos-pubu/MEET-Agenda-814039c2cbdd45139f06948b0723b843.pdf
    if (/\b(?:Santa Clara )?Valley Transportation Authority funding agreement for the Kennedy Road Sidewalk and Class II Bike Lanes Project\b/.test(summary ?? "")) {
      headline = headline?.replace(
        /^December 15 agenda listed Kennedy Road sidewalk, bike lane (?:funding|extension)$/,
        "December 15 agenda listed a proposed extension of the Kennedy Road sidewalk and bike lane funding agreement",
      );
    }
    headline = headline?.replace(
      "a proposed funding extension for the Kennedy Road sidewalk and bike lane project",
      "a proposed extension of the Kennedy Road sidewalk and bike lane funding agreement",
    ).replace(
      /^Agenda listed (?:Kennedy Road sidewalk(?: and|,) bike lane funding extension|funding extension for Kennedy Road sidewalk, bike lanes)$/,
      "Agenda listed a proposed extension of the Kennedy Road sidewalk and bike lane funding agreement",
    ).replace(
      /^December 15 agenda listed (?:townwide SB 9 lot-split zoning changes|townwide SB 9 housing rule changes|SB 9 lot-split, two-unit zoning changes|SB 9 zoning changes for lot splits and two-unit housing)$/,
      "December 15 agenda listed townwide zoning changes for SB 9 lot splits and two-unit housing",
    ).replace(
      /^December 15 agenda listed (\$[\d,]+) clean air transportation grant$/,
      "December 15 agenda listed a $1 clean air transportation grant",
    );
    summary = summary?.replace(
      "listed adoption of an ordinance amending Los Gatos zoning rules for SB 9 urban lot splits and two-unit housing developments, in response to state law changes. The amendments would apply townwide.",
      "listed a proposal to adopt an ordinance updating townwide Los Gatos zoning rules for SB 9 urban lot splits and two-unit housing developments in response to changes in state law.",
    ).replace(
      "listed a proposal to adopt an ordinance updating townwide Los Gatos zoning rules for SB 9 urban lot splits and two-unit housing developments in response to changes in state law.",
      "listed a proposed townwide zoning update for SB 9 urban lot splits and two-unit housing developments. The ordinance would respond to changes in state law.",
    ).replace(
      "listed adoption of an ordinance amending Los Gatos zoning rules for SB 9 urban lot splits and two-unit housing developments townwide, in response to state law changes.",
      "listed adoption of an ordinance that would update townwide zoning rules for SB 9 urban lot splits and two-unit housing developments in response to state law changes.",
    ).replace(
      "listed adoption of an ordinance that would update townwide zoning rules",
      "listed a proposal to adopt an ordinance updating townwide zoning rules",
    ).replace(
      "listed adoption of a townwide zoning ordinance amending SB 9 rules for urban lot splits and two-unit housing developments, responding to changes in state law.",
      "listed a proposal to adopt an ordinance updating townwide zoning rules for SB 9 urban lot splits and two-unit housing developments in response to state law changes.",
    ).replace(
      "listed an ordinance amending townwide zoning rules for SB 9 urban lot splits and two-unit housing developments, responding to changes in state law.",
      "listed an ordinance to update townwide zoning rules for SB 9 urban lot splits and two-unit housing developments in response to changes in state law.",
    ).replace(
      "listed an ordinance amending Los Gatos zoning rules for urban lot splits and two-unit housing developments under SB 9, " +
        "responding to changes in state law. The amendments would apply townwide.",
      "listed an ordinance to update zoning rules for urban lot splits and two-unit housing developments under SB 9. " +
        "The proposed amendments respond to changes in state law and would apply throughout Los Gatos.",
    );
  }
  if (item.cityId === "palo-alto" && item.source === "council") {
    headline = headline?.replace(
      "agenda listed appeal over antennas on utility poles",
      "agenda listed an appeal over antennas on utility poles",
    ).replace(
      "Agenda listed closed session on Willow Project lawsuit against Menlo Park",
      "Agenda listed a closed session on the Willow Project lawsuit against Menlo Park",
    ).replace(
      "agenda listed five-year Ada's Café lease amendment",
      "agenda listed a five-year lease amendment for Ada's Café",
    ).replace(
      "agenda listed five-year term for Ada's Café lease",
      "agenda listed a five-year term for Ada's Café lease",
    );
    const adaLeaseSummary = "The December 14 City Council agenda listed a proposed five-year lease amendment with Ada's Café for the Community Center Café at Mitchell Park.";
    summary = summary?.replace(/appeal of a director's approval (?:for|of)\b/, "appeal of a director's decision to approve")
      .replace("new antennas, equipment and seven-foot pole extensions", "new antennas, equipment, and seven-foot pole extensions")
      .replace(
        "The December 14 City Council agenda listed approval of a lease amendment with Ada's Café for the Community Center Café at Mitchell Park, for a five-year term.",
        adaLeaseSummary,
      ).replace(
        "The December 14 City Council agenda listed approval of a lease amendment with Ada's Café, for a five-year term, for the Community Center Café at Mitchell Park.",
        "The December 14 City Council agenda listed a proposal to approve a lease amendment with Ada's Café. The amendment would set a five-year term for the Community Center Café at Mitchell Park.",
      ).replace(
        "The December 14 City Council agenda listed a lease amendment for approval. The amendment with Ada's Café would cover a five-year term for the Community Center Café at Mitchell Park.",
        adaLeaseSummary,
      );
  }
  if (item.cityId === "campbell" && item.source === "council" && typeof summary === "string") {
    headline = headline?.replace(
      "December 15 agenda listed updated building and fire codes",
      "December 15 agenda listed proposed updates to building and fire codes",
    ).replace(
      "Agenda listed single-family rezoning for 480 Chapman Drive",
      "Agenda listed a proposal to rezone 480 Chapman Drive for single-family housing",
    ).replace(
      "December 15 agenda listed 480 Chapman Drive residential rezoning",
      "December 15 agenda listed residential rezoning at 480 Chapman Drive",
    ).replace(
      /^December 15 agenda listed replacement housing and demolition control (?:ordinance|rules)$/,
      "December 15 agenda listed an ordinance on replacement housing and demolition control",
    );
    summary = summary.replace(
      /(listed a second reading of Ordinance \d+-\d+), (?:to adopt|which would adopt) a Replacement Housing and Demolition Control Ordinance\./,
      "$1 on replacement housing and demolition control.",
    ).replace(
      /listed a second reading of Ordinance (\d+-\d+), a Replacement Housing and Demolition Control Ordinance\./,
      "listed a second reading of the Replacement Housing and Demolition Control Ordinance ($1).",
    ).replace("listed a second reading to rezone ", "listed a second reading of an ordinance to rezone ")
      .replace(/listed a second reading to re-adopt (?=the \d{4} California Building Code series)/i,
        "listed a second reading of the proposal to re-adopt ")
      .replace(
        "with local amendments, including fire, energy, electrical, plumbing and wildland-urban interface codes.",
        "with local amendments. The proposal covers fire, energy, electrical, plumbing, and wildland-urban interface codes.",
      )
      .replace(
        "listed a second reading to re-adopt 2025 California building and fire codes with local amendments, " +
          "including building, residential, energy, electrical, plumbing and wildland-urban interface codes.",
        "listed a second reading of a proposal to re-adopt the 2025 California building and fire codes with local amendments. " +
          "The proposal covers building, residential, energy, electrical, plumbing, and wildland-urban interface codes.",
      )
      .replace(
        "with local amendments, including the Residential, Energy, Electrical, Plumbing and Wildland-Urban Interface codes.",
        "with local amendments. The proposal covers the Residential, Energy, Electrical, Plumbing, and Wildland-Urban Interface codes.",
      )
      .replace(/listed a second reading to adopt (?:the )?(?=\d{4} California building and fire codes\b)/,
        "listed a second reading of a proposal to adopt the ");

    // The November 10 planning packet identifies the existing home. The
    // December 15 council agenda, item 7.5, lists the zoning map amendment.
    // https://campbellca.gov/AgendaCenter/ViewFile/Agenda/_11102026-3297#page=2
    if (item.date === "2026-12-15"
        && item.sourceRecordId === "escribe-pub-campbell.escribemeetings.com-1f04de64-a608-4344-bf2e-f677614b88cf") {
      headline = headline?.replace(
        /^December 15 agenda listed (?:rezoning 480 Chapman Drive for single-family homes|residential rezoning at 480 Chapman Drive|rezoning for a Chapman Drive home)$/,
        "December 15 agenda listed a proposal to rezone 480 Chapman Drive",
      );
      summary = summary.replace(
        "a second reading of an ordinance rezoning 480 Chapman Drive",
        "a second reading of an ordinance to rezone 480 Chapman Drive",
      ).replace(
        /to rezone 480 Chapman Drive from Neighborhood Commercial to R-1-10, a single-family residential zone\.$/,
        "$& The change would align the zoning with the property's existing use as a single-family home.",
      );
    }
  }

  if (item.cityId === "san-jose" && item.source === "permit" && typeof summary === "string") {
    // The Dec. 8–15 shortlist omitted detached ADU permit 2019-152214-RS.
    // Retain the four documented conversions if the old copy is replayed.
    const partialCount = [
      "Of the 9 ADU permits in the feed, four are garage conversions: Markham Av, Marchant Dr, Harmony Ln and Flickinger Av.",
      "The records list 9 permits for accessory dwelling units, including four for garage conversions on Markham Avenue, Marchant Drive, Harmony Lane, and Flickinger Avenue.",
      // The next export added a Dec. 14 reroof (2026-151686-RS). The ten
      // permits classified as new construction were no longer the full count.
      "San José's Dec. 8–15 records list 10 permits for accessory dwelling units. Four cover garage conversions on Markham Avenue, Marchant Drive, Harmony Lane, and Flickinger Avenue.",
    ].find(lead => summary.startsWith(lead));
    if (partialCount) {
      if (headline === "The feed lists 9 ADU permits, many for garage conversions"
          || headline === "Four of nine ADU permits cover garage conversions") {
        headline = "Four San José ADU permits cover garage conversions";
      }
      summary = summary.replace(partialCount,
        "Four permits for accessory dwelling units cover garage conversions on Markham Avenue, Marchant Drive, Harmony Lane, and Flickinger Avenue.");
    }
    headline = headline?.replace(/^Permit issued for new single-family residence on Francisco Palou Ct$/,
      "Permit issued for new single-family home on Francisco Palou Court")
      .replace(/^Four new single-family home permits issued on Francisco Palou Court$/,
        "Four permits issued for new single-family homes on Francisco Palou Court")
      .replace(/^New single-family home permits issued on Francisco Palou Court$/,
        "Permits issued for new single-family homes on Francisco Palou Court")
      .replace(/^Permit issued for rebuilt single-family home on split lot, Dry Creek Rd$/,
        "Dry Creek Road permit covers a home rebuild on a subdivided lot")
      .replace(/^Dry Creek Road home permitted for additions and alterations$/,
        "Permit issued for additions and alterations to a Dry Creek Road home")
      .replace(/^New-construction ADU permits issued across several San José addresses$/,
        "San José issues permits to build accessory dwelling units");
    summary = summary.replace(
      /^Permits for new accessory dwelling units were issued ([A-Z][a-z]{2}\. \d{1,2}–\d{1,2}) at /,
      "San José issued permits $1 for new accessory dwelling units at ",
    ).replace(
      /Homeowners weighing a backyard unit can use their declared permit valuations, which range from (\$[\d,]+(?:\.\d{2})?) to (\$[\d,]+(?:\.\d{2})?), as reference points, though these are not actual construction costs\./,
      "The declared permit values range from $1 to $2 and offer a rough guide for homeowners considering a backyard unit. Actual construction costs can differ.",
    ).replace(
      /^A building permit was issued for additions and alterations to a single-family home at 876 Dry Creek Road, with a permit valuation of (\$[\d,]+)\. That is a sizable figure for work on an existing house, though the record doesn't detail the scope\.$/,
      "A building permit covers additions and alterations to a single-family home at 876 Dry Creek Road. The permit lists a valuation of $1 but doesn't detail the scope.",
    ).replace(
      "Permits for new single-family residences at 2227, 2231, 2235 and 2239 Francisco Palou Court were issued Dec. 15–16, 2026.",
      "San José issued permits Dec. 15–16, 2026, for new single-family homes at 2227, 2231, 2235, and 2239 Francisco Palou Court.",
    ).replace(
      /^Building permits were issued for new single-family residences at (2227, 2231, 2235 and 2239 Francisco Palou Court), with permit valuations ranging from (\$[\d,]+(?:\.\d{2})?) to (\$[\d,]+(?:\.\d{2})?)\./,
      "Building permits for new single-family homes at $1 list valuations ranging from $2 to $3.",
    ).replace(
      /^Four listed permits, issued ([^,]+), are for new single-family residences at ([^.]+ Francisco Palou Court), with permit valuations from (\$[\d,.]+) to (\$[\d,.]+) each\./,
      "Four permits issued $1 cover new single-family homes at $2. Permit valuations range from $3 to $4.",
    ).replace(
      /^Four listed permits issued ([^,]+) cover new single-family residences at (2227, 2231, 2235) and (2239 Francisco Palou Court), with permit valuations from (\$[\d,]+(?:\.\d{2})?) to (\$[\d,]+(?:\.\d{2})?) each\./,
      "Four permits issued $1 cover new single-family homes at $2, and $3. Valuations for individual permits range from $4 to $5.",
    ).replace(
      "The description for 2239 identifies it as Lot 40 of Comm Hill 3.2, pointing to new housing on Communications Hill.",
      "The permit for 2239 describes the property as Lot 40 of Comm Hill 3.2, pointing to new housing on Communications Hill.",
    ).replace(
      "The description for 2239 identifies it as Lot 40 of Comm Hill 3.2, pointing to new for-sale or rental " +
        "housing on Communications Hill, though the records don't say which.",
      "The description identifies 2239 as Lot 40 of Comm Hill 3.2, pointing to new housing on Communications Hill. " +
        "The records don't say whether the homes will be sold or rented.",
    ).replace(
      /^Permits issued ([^,]+) cover new single-family residences at (2227, 2231, 2235 and 2239 Francisco Palou Court), with permit valuations from (\$[\d,]+(?:\.\d{2})?) to (\$[\d,]+(?:\.\d{2})?) each\./,
      "Permits issued $1 cover new single-family homes at $2. Valuations for individual permits range from $3 to $4.",
    ).replace(
      'The description for 2239 labels it "Comm Hill 3.2," an apparent reference to Communications Hill, so neighbors there may want to watch this address cluster.',
      'The permit description for 2239 uses the label "Comm Hill 3.2," an apparent reference to Communications Hill.',
    ).replace(
      'The permit for 2239 labels it Lot 40 of "Comm Hill 3.2," which is useful to know if you\'re following new housing in the Communications Hill area.',
      'The permit identifies 2239 as Lot 40 of "Comm Hill 3.2" in the Communications Hill area.',
    ).replace(
      'The permit identifies 2239 as Lot 40 of "Comm Hill 3.2" in the Communications Hill area.',
      'The permit for 2239 lists the property as Lot 40 of "Comm Hill 3.2" in the Communications Hill area.',
    ).replace(/Declared permit valuations range from (\$[\d,.]+) to (\$[\d,.]+) each\./,
      "Declared valuations for individual permits range from $1 to $2.").replace(
      /(Francisco Palou Court), with the 2239 permit labeled "([^"]+)\."/,
      '$1. The permit for 2239 is labeled "$2."',
    ).replace(
      /Declared permit valuations for the four listed permits range from (\$[\d,.]+) to (\$[\d,.]+) each\./,
      "Declared permit valuations range from $1 to $2.",
    ).replace(
      "2227, 2231, 2235 and 2239 Francisco Palou Court, with the 2239 permit labeled Comm Hill 3.2 (Communications Hill).",
      '2227, 2231, 2235, and 2239 Francisco Palou Court. The permit for 2239 is labeled "Comm Hill 3.2" (Communications Hill).',
    ).replace(
      /One description carries the label "Comm Hill 3\.2(?:\."|," which residents following new housing may want to track\.)$/,
      'The label "Comm Hill 3.2" appears in one permit description.',
    ).replace(
      /^A building permit was issued for a new single-family (?:home|residence) \(Plan ([\w-]+), '?Lot (\d+)'?\) at (9 Aldeia Drive), with a permit valuation of (\$[\d,]+(?:\.\d{2})?)\./,
      "The permit for a new single-family home at $3 lists a valuation of $4. It identifies the project as Plan $1, Lot $2.",
    ).replace(
      /^A building permit was issued for a new single-family residence at (2235 Francisco Palou Court), with a permit valuation of (\$[\d,]+(?:\.\d{2})?)\./,
      "The building permit for a new single-family home at $1 values the work at $2.",
    ).replace(
      /^A building permit was issued for a new single-family house described as a "Parcel A Rebuild On a Subdivided Lot Split" at (1724 Dry Creek Road), with a permit valuation of (\$[\d,]+(?:\.\d{2})?)\.(?: The description points to a lot that has been divided, with this permit covering one of the resulting parcels\.)?/,
      "A building permit covers a single-family home rebuild on Parcel A of a subdivided lot at $1. The permit values the work at $2.",
    ).replace(
      "Two are tagged as code cases (Marchant Dr and Flickinger Av), the latter described as legalizing an existing attached garage conversion.",
      "The Marchant Drive and Flickinger Avenue permits are flagged as code cases. The Flickinger Avenue permit is meant to legalize an existing conversion of an attached garage.",
    ).replace(
      /^A new single-family home, described as a rebuild on a lot split into Parcel A, received a building permit at (1724 Dry Creek Road), with a permit valuation of (\$[\d,]+)\./,
      "The building permit for a new single-family home at $1 describes the project as a rebuild on Parcel A of a subdivided lot. The permit lists a valuation of $2.",
    ).replace(
      /^A tenant improvement permit was issued for (POP MART TI #\d+) at (925 Blossom Hill Road), an interior build-out of an existing retail building, with a permit valuation of (\$[\d,.]+)\./,
      "A tenant improvement permit for $1 covers an interior build-out at $2. The permit values the work in the existing retail building at $3.",
    ).replace(
      /^A tenant improvement permit was issued for PNC Bank at (3155 Olsen Drive), an office use, with a permit valuation of (\$[\d,.]+)\. The work is an interior build-out of an existing building rather than a new structure\./,
      "A tenant improvement permit covers PNC Bank's office build-out inside an existing building at $1. The permit lists a valuation of $2.",
    );
  }

  if (item.cityId === "campbell" && item.date === "2026-12-15" && item.meetingBody === "City Council"
      && item.sourceRecordId === "7561" && item.sourceUrl === "https://www.youtube.com/watch?v=j6B4xqjgRCI") {
    // City roster: https://www.campbellca.gov/189/City-Council
    // Election records: https://www.campbellca.gov/1268/November-3-2026-General-Municipal-Electi
    headline = headline?.replace(/\b(?:Heinz|Heinds)\b/g, "Hines");
    summary = summary?.replace(/\b(?:Heinz|Heinds)\b/g, "Hines")
      .replace(/\bDarius Sorabji\b/g, "Daraius Sorabji");
  }

  if (item.cityId === "campbell" && item.date === "2026-12-08" && item.meetingBody === "Planning Commission"
      && item.sourceRecordId === "7500" && item.sourceUrl === "https://www.youtube.com/watch?v=2VDZJkRYBhs") {
    // The first housing roll call has two no votes. Only one commissioner
    // opposed the later motion on inclusionary housing. During oral requests
    // at least one neighbor explicitly said they did not sign the release.
    // Whole Foods lists the Campbell store at 1690 South Bascom Avenue.
    // https://www.wholefoodsmarket.com/stores/campbell
    summary = summary
      .replace(/\b1960 (?=(?:South|S\.?) Bascom (?:Avenue|Ave)\b)/g, "1690 ")
      .replace(/\bvoted 6[-–]1(?= to recommend that housing projects of 10 units or fewer be (?:approved|considered) ministerially\b)/,
        "voted 5-2")
      .replace("to recommend that staff approve housing projects of 10 units or fewer through ministerial review",
        "to ask the City Council to make housing projects of 10 units or fewer subject to ministerial review")
      // Item 4's staff report keeps the rate and proposes a partial fee option.
      // https://www.campbellca.gov/AgendaCenter/ViewFile/Agenda/_12082026-3308
      .replace("to keep inclusionary housing requirements as staff proposed, rejecting a subcommittee plan to cut the rate for denser projects from 15% to 10%.",
        "to back staff's proposal to keep the 15% affordable housing requirement for denser projects and let developers meet part of it by paying a fee. The subcommittee had proposed lowering the rate to 10%.")
      .replace("During oral requests on December 8, five speakers said they signed to end the 1954 one-story covenant after being told of a two-story family remodel, but an application for six three-story townhomes had already been filed.",
        "On December 8, neighbors said they were asked to lift a 1954 one-story restriction for a family remodel at 1995 White Oaks Road. They said a preliminary application for six three-story townhomes was already on file.")
      .replace("At the December 8 meeting, residents alleged they signed away a 1954 one-story covenant believing it was for a family remodel, not six three-story townhomes. Staff said the applications are ministerial and cannot come before the commission or be appealed.",
        "On December 8, neighbors said they were asked to lift a 1954 one-story restriction for a family remodel at 1995 White Oaks Road. They said a preliminary application for six three-story townhomes was already on file. Staff said the applications would be handled by staff, with no hearing or appeal before the Planning Commission or City Council.")
      .replace("the whole-body/grocery separation", "the rule separating the Whole Body and grocery sections");
    headline = headline?.replace(/^Planning Commission OKs Whole Foods remodel, (\d+-\d+), with holiday trailer permit condition$/,
      "Commission approves Whole Foods remodel $1, requires permits for holiday storage trailers")
      .replace("Planning Commission OKs Whole Foods remodel, adds permit for storage trailers",
        "Planning Commission approves Whole Foods remodel, requires permits for storage trailers")
      .replace("Planning Commission backs 10-unit ministerial cutoff and keeps affordable housing rules",
        "Commission backs 10-unit limit for ministerial housing approval, keeps affordability rules")
      .replace("White Oaks Road neighbors say signatures were obtained for 1995 White Oaks demolition",
        "Neighbors question request to lift one-story restriction at 1995 White Oaks Road")
      .replace("White Oaks Manor neighbors say signatures were misused for six-townhome plan at 1995 White Oaks Road",
        "Neighbors question request to lift one-story restriction at 1995 White Oaks Road")
      .replace(/^Planning Commission (\d+-\d+) approves Whole Foods remodel, lifts indoor seating cap$/,
        "Planning Commission approves Whole Foods remodel $1, lifts indoor seating cap")
      .replace("Residents say White Oaks Road neighbors were misled on covenant signatures",
        "Residents say they were misled about White Oaks Road building plans")
      .replace("Commission backs 10-unit ministerial threshold, rejects affordable housing rule changes",
        "Commission backs 10-unit limit for ministerial housing approval, rejects affordability rule changes")
      .replace("Commission backs sending business permit streamlining package to City Council",
        "Commission backs sending City Council a plan to simplify business permits")
      .replace(/^Commission backs ministerial approval for housing up to (\d+) units, rejects inclusionary cut$/,
        "Commission backs staff approval for projects of up to $1 homes, opposes easing affordability rules")
      .replace(/^Commission backs ministerial review for housing projects up to (\d+) units$/,
        "Commission backs ministerial review for housing projects with up to $1 units")
      .replace(/^Planning Commission approves Whole Foods remodel, lifts (\d+)-seat indoor limit$/,
        "Planning Commission approves Whole Foods remodel and lifts cap of $1 indoor seats")
      .replace(/^Commission backs streamlining permits for restaurants, retail, auto and R&D uses$/,
        "Commission backs simpler permitting for restaurant, retail, automotive and R&D uses")
      .replace("limit for ministerial housing approval, keeps affordable requirements",
        "limit for ministerial housing approval, keeps affordability rules");
    summary = summary.replace("merging the Whole Foods and grocery areas", "removing the separation between the Whole Body and grocery sections")
      .replace(/^On December 8 the Planning Commission voted /, "On December 8, the Planning Commission voted ")
      .replace(/the Whole Foods conditional use permit at 1690 S\. Bascom Avenue\.? It lifts the (\d+)-seat indoor cap and the Whole Body\/grocery separation rule, and requires a temporary use permit for the seasonal holiday storage trailers\./,
        "Whole Foods' conditional use permit at 1690 S. Bascom Avenue. The change lifts the $1-seat indoor limit, ends the rule separating the Whole Body and grocery sections, and requires a temporary use permit for holiday storage trailers.")
      .replace(/the Whole Foods conditional use permit at 1690 S\. Bascom Avenue, lifting the (\d+)-seat indoor limit and the rule separating the Whole Body and grocery sections\./,
        "Whole Foods' conditional use permit at 1690 S. Bascom Avenue. The change lifts the $1-seat indoor limit and ends the rule separating the Whole Body and grocery sections.")
      .replace("They also forwarded a business permit streamlining report to council.",
        "They also sent the council a report on streamlining business permits.")
      .replace("At the December 8 meeting, White Oaks Manor residents said they signed to cancel a 1954 one-story covenant after being told 1995 White Oaks Road would get a second story, but six three-story townhomes were proposed. Staff said the applications are ministerial and cannot go to the commission.",
        "On December 8, White Oaks Manor residents said they signed to lift a 1954 one-story covenant after being told 1995 White Oaks Road would get a second story. The proposal was for six three-story townhomes. Staff said the applications are ministerial and cannot go to the commission.")
      .replace(/lifting the (\d+)-seat indoor seating cap/, "lifting the $1-seat limit inside the store")
      .replace(/the Campbell Whole Foods permit at (1690 S\. Bascom Avenue), allowing the Whole Body area to merge into the grocery store and removing the (\d+) indoor seat cap\. It added a condition/,
        "the permit for Whole Foods at $1 in Campbell. The change allows the store to incorporate the Whole Body section and lifts the limit of $2 indoor seats. The commission added a condition")
      .replace(/to forward a (\d+-item) subcommittee report to City Council\. It proposes easing permits for /,
        "to send the City Council a $1 subcommittee report. The report proposes simplifying the permit process for ")
      .replace("brewery tastings; council direction would come before any ordinance drafting.",
        "brewery tastings. The council would give direction before any ordinance is drafted.")
      .replace(/to recommend that housing projects of (\d+) units or fewer be approved ministerially \(staff-only, no hearing\)\. They then adopted staff's recommendation/,
        "to recommend ministerial approval for housing projects of $1 units or fewer. Staff could approve those projects without a hearing. Commissioners then adopted staff's recommendation")
      .replace("Proposals include easing permits for", "Proposals include simplifying the permit process for");
  }

  if (item.cityId === "palo-alto" && item.date === "2026-12-07" && item.meetingBody === "City Council"
      && item.sourceRecordId === "56" && item.sourceUrl === "https://cities-index.com/palo_alto/2026-12-07-city-council/agenda.html") {
    // The financing resolution sets a ceiling on the principal amount.
    if ((headline === "Palo Alto agenda lists $77 million electric bond for grid upgrades"
          || headline === "Agenda listed $77 million electric bond for grid upgrades")
        && /electric revenue bonds (?:of )?up to \$77,000,000(?=\s|\.(?!\d)|$)/.test(summary)) {
      headline = "Palo Alto agenda lists up to $77 million in electric bonds for grid upgrades";
    }
    headline = headline?.replace(
      /^Palo Alto agenda (?:lists|listed) up to (\$[\d.]+ million) in electric bonds\b/,
      "Palo Alto agenda listed up to $1 in electric revenue bonds",
    )
      // Item 10 concerns the tentative map for new lots.
      .replace(/^Agenda listed (\d+)-(?:home|lot) subdivision at 531 Stanford(?: Avenue)?$/,
        "Dec. 7 agenda listed a proposed $1-lot subdivision at 531 Stanford Avenue")
      .replace(/^531 Stanford: map to split one parcel into (\d+) lots$/,
        "Dec. 7 agenda listed a proposed $1-lot subdivision at 531 Stanford");
    summary = summary?.replace(/authorizing tax-exempt electric revenue bonds (?:of )?up to (\$[\d,]+(?:\.\d{2})?)(?= to finance )/,
      "authorizing up to $1 in tax-exempt electric revenue bonds")
      .replace(/(authorizing up to \$[\d,]+(?:\.\d{2})? in tax-exempt electric revenue bonds) to finance the Grid Modernization for Electrification project, as recommended by the Finance Committee\./,
        "$1. The Finance Committee recommended the bonds to fund the Grid Modernization for Electrification project.")
      .replace(/^The December 7 City Council agenda listed a public hearing on a tentative map (?=to (?:divide|split) .+ at 531 Stanford )/,
        "The December 7 City Council agenda called for a public hearing on a tentative map ")
      .replace(/a tentative map to split one ([\d,]+-square-foot) RM-30 \(TOD\) parcel at 531 Stanford into (\d+) fee-simple lots with a private road, exempt from CEQA under Assembly Bill (\d+)\./,
        "a tentative map to divide a $1 parcel at 531 Stanford into $2 fee-simple lots with a private road. The agenda listed the proposed subdivision of the RM-30 (TOD) parcel as exempt from CEQA under Assembly Bill $3.");
  }

  // Dec. 2 item 1 concerns hours under an existing permit. Use the name
  // in the original, and distinguish the commission's decision from the appeals.
  if (item.cityId === "los-gatos" && item.date === "2026-12-02" && item.meetingBody === "Town Council"
      && item.sourceRecordId === "7473" && item.sourceUrl === "https://cities-index.com/los_gatos/2026-12-02-city-council/agenda.html"
      && /West Valley Muslim Association/i.test(summary) && /16769 Farley Road/i.test(summary) && /appeals?/i.test(summary)) {
    return {
      ...item,
      headline: "Dec. 2 agenda listed appeals over longer hours on Farley Road",
      summary: "The Los Gatos Town Council agenda listed appeals of the Planning Commission's decision to allow longer hours for the West Valley Muslim Association at 16769 Farley Road.",
      sourceUrl: "https://mccmeetings.blob.core.usgovcloudapi.net/losgatos-pubu/MEET-Agenda-3d66051af9e243648e1074fe18637bb7.pdf",
    };
  }

  if (item.cityId === "palo-alto" && item.date === "2026-11-30" && item.meetingBody === "City Council"
      && item.sourceRecordId === "7503" && item.sourceUrl === "https://cityofpaloalto.primegov.com/Portal/Meeting?compiledMeetingDocumentFileId=22165") {
    // Items 8 and 13. Preserve the civil-enforcement qualifier in the
    // headline and distinguish a housing proposal from an approved project.
    if (/civil immigration enforcement/i.test(summary) && /staging/i.test(summary)) {
      headline = "Palo Alto agenda listed proposed ban on staging civil immigration enforcement";
      summary = "A resolution on the November 30 City Council agenda would bar the use of city-owned or city-controlled property as staging areas, processing sites, or bases of operations for civil immigration enforcement. It specifically named parking lots, vacant lots, and garages.";
    } else if (/450 Lytton Avenue/i.test(summary) && /72 (?:residential )?(?:dwelling units|homes|apartments)/i.test(summary)) {
      headline = "Palo Alto agenda listed 72 proposed homes on a city parking lot";
      summary = "The November 30 agenda listed a hearing on a six-story, 100% affordable housing proposal for Lot T at 450 Lytton Avenue. It also listed a $5.5 million construction loan agreement and an option to lease the land.";
    }
  }

  if (
    item.cityId === "palo-alto" &&
    item.date === "2026-12-03" &&
    item.sourceRecordId === "55" &&
    item.sourceUrl === "https://cityofpaloalto.primegov.com/Portal/Meeting?compiledMeetingDocumentFileId=22117" &&
    item.meetingBody === "Architectural Review Board" &&
    /\bKeys School\b/i.test(headline + " " + summary)
  ) {
    headline = "Board agenda listed early review of Keys School expansion and parking garage";
    if (/\bRM[-\u2010-\u2014\s]*40\b/i.test(summary)) {
      // Item 3's parcel table gives the parcel-specific designations.
      // https://cityofpaloalto.primegov.com/api/compilemeetingattachmenthistory/historyattachment/?historyId=bd02dd4a-b9ee-4797-bb7d-40f8455b6553
      summary = "The December 3 Architectural Review Board agenda listed a preliminary review of the Keys School campus expansion at 3981 El Camino Real. " +
        "The proposal includes new buildings, a parking garage, and a merger with the lot at 3945 El Camino Real. " +
        "The staff report lists the school parcel as Service Commercial (CS) and the adjoining lot as split between CS and medium-density multifamily residential (RM-30).";
    } else if (typeof summary === "string") {
      summary = summary.replace("a lot merger with 3945 El Camino Real.", "a merger with the lot at 3945 El Camino Real.");
    }
  }

  if (
    item.cityId === "palo-alto" &&
    item.date === "2026-11-30" &&
    ["53", "7503"].includes(item.sourceRecordId) &&
    item.sourceUrl === "https://cityofpaloalto.primegov.com/Portal/Meeting?compiledMeetingDocumentFileId=22165" &&
    item.meetingBody === "City Council" &&
    /\b3525 Park Boulevard\b/i.test(summary) &&
    /\b3543 Park Boulevard\b/i.test(summary)
  ) {
    // Item 5 gives both proposed purchase prices.
    // https://cityofpaloalto.primegov.com/Portal/Meeting?compiledMeetingDocumentFileId=22165
    return {
      ...item,
      headline: "Palo Alto agenda listed two Park Boulevard purchase agreements",
      summary: "The November 30 City Council agenda listed purchase agreements for 3525 Park Boulevard at $2,200,000 and 3543 Park Boulevard at $2,498,000.",
    };
  }

  return { ...item, headline, summary: polishCivicCopy(summary, options) };
}

export function polishCivicTopic(text, options) {
  let copy = polishCivicCopy(text, options);
  if (typeof copy === "string") {
    copy = copy.replace("and second reading of Ordinance 26-2356", "and the second reading of Ordinance 26-2356")
      .replace(/^Council is asked to /, "The Council is asked to ")
      .replace(/^Vice Mayor: /, "Vice mayor: ")
      .replace("serve as Vice Mayor,", "serve as vice mayor,")
      .replace(/^Proposed contract with Lignum Mellis of San Francisco, for no more than (\$[\d,]+) plus up to (\d+(?:\.\d+)?%) contingency, to complete the Building B Park Expansion Project\b/,
        "Proposed contract with Lignum Mellis of San Francisco to complete the Building B Park Expansion Project for up to $1, plus a contingency of up to $2")
      .replace(/^(Proposed \$[\d,]+ contract with ELECCO of Milpitas, plus )up to (\d+(?:\.\d+)?%) contingency,/,
        "$1a contingency of up to $2,")
      .replace(/^Discussion of a potential annexation of the Mountain Winery property, with (?:the )?Council asked to direct staff on any additional work it (?:wants|wanted) done\.?$/,
        "The agenda listed a discussion of the possible annexation of the Mountain Winery property. The Council was asked to give staff direction on any follow-up work.")
      .replace("Cal Water presentation on water conservation measures, and a proposed Transit Signal Priority Policy",
        "Cal Water presentation on water conservation measures and a proposed Transit Signal Priority Policy")
      .replace("(mixed-use) and the other is at ", "(mixed-use), and the other is at ")
      .replace("Freyer & Laureta, Inc. for $", "Freyer & Laureta, Inc., for $")
      .replace("S & H Construction, Inc. for the Plaza del Sol Phase II ReBid Project",
        "S & H Construction, Inc., for the Plaza del Sol Phase II ReBid Project");
  }
  if (options?.cityId === "mountain-view" && copy === "Proposed adoption of a strategy for low- and middle-income homeownership") {
    copy = "Proposed adoption of a strategy to support homeownership for low- and middle-income households";
  }
  if (options?.cityId === "los-altos" && typeof copy === "string") {
    copy = copy.replace(
      /^Design contract with (Freyer & Laureta, Inc\., for the FY \d{4}\/\d{2} Structural Reach Replacement \(Project \w+\)), in the amount of (\$[\d,]+(?:\.\d{2})?), with the City Manager authorized to execute the agreement$/,
      "A $2 design contract with $1 and authorization for the City Manager to sign the agreement",
    );
  }
  if (options?.cityId === "campbell" && typeof copy === "string") {
    copy = copy.replace(/; the Planning Commission recommends approval\.?$/, ". The Planning Commission recommends approval.")
      .replace(/^(?:Declaring results of the|The council is to declare the results of the) (.+? city election), (?:with the City Clerk to administer|and the City Clerk is to administer) oaths of office\.?$/,
        "The agenda calls for the council to declare the results of the $1 and for the city clerk to administer oaths of office.")
      .replace("for city attorney services, and a resolution honoring", "for city attorney services and a resolution honoring")
      .replace(/Emergency motel program and library project: Consent item to add (\$[\d,]+) to the Silicon Valley Independent Living Center contract for the Emergency Motel Program \(new total not to exceed (\$[\d,]+), term extended through (\w+ \d{1,2}, \d{4})\); also on the agenda, accepting/,
        "A consent item would add $1 to the Silicon Valley Independent Living Center contract for the Emergency Motel Program. It would raise the cap to $2 and extend the contract through $3. The agenda also calls for accepting")
      .replace("Renovations Project and accepting Organized Retail Theft Prevention grant funds", "Renovations Project and Organized Retail Theft Prevention grant funds")
      .replace(/a resolution honoring William Seligmann's (\d+ years) of service on retirement, and/,
        "a resolution honoring retiring City Attorney William Seligmann for $1 of service, plus")
      .replace(
        /(the city's Housing Element|for city attorney services|on an amended East Campbell Avenue Plan Lines Map|and the City Clerk is to administer oaths of office|and for the city clerk to administer oaths of office)$/,
        "$1.",
      )
      .replace(/; also on the agenda are acceptance of Library Renovations \(Measure O\) improvements and an Organized Retail Theft Prevention grant\.?$/,
        ". The agenda also lists acceptance of the Library Renovations (Measure O) improvements and an Organized Retail Theft Prevention grant.");
  }
  if (options?.cityId === "cupertino" && typeof copy === "string") {
    copy = copy.replace(
      "Proposed ordinance, under state law AB 1572, to ban using drinking water on \"nonfunctional\" (essentially decorative) turf",
      "Proposed ordinance under state law AB 1572 to ban the use of drinking water on \"nonfunctional\" (essentially decorative) turf",
    ).replace(
      "Proposal to cancel the Council's November 17 action",
      "Proposal to cancel the council's November 17 action",
    ).replace(
      /^Public hearing on (The Hanover Company's \d+-unit) apartment proposal at ([^,]+ Stevens Creek Boulevard), replacing office buildings and including tree removal\.?$/,
      "The agenda lists a public hearing on $1 apartment proposal at $2. The project would replace office buildings and include tree removal.",
    ).replace(
      /^Consent Calendar \(Items (\d+[-–]\d+), routine items that may be approved with one motion\) includes: second reading of /,
      "The consent calendar covers routine Items $1, which may be approved in one motion. It includes a second reading of ",
    ).replace(
      /^Action Calendar: a Capital Improvement Programs Status Report, and the City Manager's First Quarter Financial Report/,
      "The action calendar lists a Capital Improvement Programs Status Report and the City Manager's First Quarter Financial Report",
    ).replace(
      /(; )(on-call environmental review agreements with [^;]+); (?=a second amendment with David Carroll and Associates, Inc\. for audiovisual repair and maintenance\b)/,
      "$1and $2. The consent calendar also includes ",
    ).replace(
      "; and declaring properties as potential fire hazards from weeds for the Weed Abatement Program, with a hearing set for ",
      ". The agenda also lists a Weed Abatement Program item to declare that weeds pose potential fire hazards on certain properties, with a hearing set for ",
    ).replace(
      /(for a \$[\d,.]+ increase) to fund balance\b/,
      "$1 in the fund balance",
    ).replace(
      "Oath of office for the recently elected Councilmembers",
      "Oath of office for the recently elected councilmembers",
    ).replace(
      "Councilmembers to elect a Mayor and a Vice Mayor, followed by the Mayor and Vice Mayor taking their oaths of office",
      "Councilmembers to elect a mayor and vice mayor, followed by oaths of office for both",
    ).replace("Consent item to award Biggs Cardosa Associates, Inc. a design services agreement",
      "Consent item to award Biggs Cardosa Associates, Inc., a design services agreement")
      .replace(
        /^Consent calendar item to award a design services agreement to Biggs Cardosa Associates, Inc\. for the McClellan Road Bridge Project, not to exceed (\$[\d,.]+), with direction/,
        "Consent item to award Biggs Cardosa Associates, Inc., a design services agreement (not to exceed $1) for the McClellan Road Bridge Project, with direction",
      )
      .replace(
        /^Consent item to award Biggs Cardosa Associates, Inc\., a design services agreement \(not to exceed (\$[\d,.]+)\) for the McClellan Road Bridge Project, with direction for staff to return to Council with Feasibility Study findings and recommendations\.$/,
        "A consent item would award Biggs Cardosa Associates, Inc., a design services agreement of up to $1 for the McClellan Road Bridge Project. " +
          "It would also direct staff to report the feasibility study's findings and recommendations to the council.",
      )
      .replace(
        /^(A consent item would award Biggs Cardosa Associates, Inc\., a design services agreement) of up to (\$[\d,.]+ for the McClellan Road Bridge Project)\./,
        "$1 worth up to $2.",
      )
      .replace(
        /^Proposed design services agreement with Biggs Cardosa Associates, up to (\$[\d,]+), for the McClellan Road Bridge Project, with feasibility study findings to come back to the Council\.?$/,
        "Proposed design services agreement of up to $1 with Biggs Cardosa Associates for the McClellan Road Bridge Project. " +
          "The council would receive the feasibility study's findings.",
      )
      .replace(
        /^(Proposed design services agreement of up to \$[\d,]+ with Biggs Cardosa Associates for the McClellan Road Bridge Project\.) The feasibility study findings would go back to the council\.$/,
        "$1 The council would receive the feasibility study's findings.",
      )
      .replace(
        /^Consent item for a first amendment to the Microsoft Volume Licensing agreement with Dell Marketing, L\.P\., adding (\$[\d,.]+) for a new not-to-exceed total of (\$[\d,.]+) through (\w+ \d{4}), along with Budget Modification No\. ([\d-]+) increasing appropriations by (\$[\d,.]+)\.$/,
        "A proposed first amendment to the Microsoft Volume Licensing agreement with Dell Marketing, L.P., would add $1, raising the cap to $2 through $3. " +
          "The same consent item includes Budget Modification No. $4, which would increase appropriations by $5.",
      )
      .replace(
        /^Consent calendar item to amend the Microsoft Volume Licensing agreement with Dell Marketing, L\.P\., adding (\$[\d,.]+) for a new not-to-exceed total of (\$[\d,.]+) through (\w+ \d{4}), along with a budget modification increasing appropriations by (\$[\d,.]+)\.$/,
        "A proposed amendment to the Microsoft Volume Licensing agreement with Dell Marketing, L.P., would add $1, raising the cap to $2 through $3. " +
          "The same consent item includes a budget modification that would increase appropriations by $4.",
      )
      .replace("a tree removal permit; the site is on Sites", "a tree removal permit. The development would occupy Sites")
      .replace("under SB 707, and rescinding the", "under SB 707, and a proposal to rescind the")
      .replace("Stevens Creek Boulevard, replacing existing office buildings; the item includes",
        "Stevens Creek Boulevard. The development would replace existing office buildings. The item includes");
  }
  // The December 8 Mountain View agenda lists park fees under item 6.1
  // and the proposed hotel tax increase under item 7.1.
  if (options?.cityId === "mountain-view" && typeof copy === "string") {
    copy = copy.replace(
      "Marine Way, Ravendale Drive and North Bernardo Avenue",
      "Marine Way, Ravendale Drive, and North Bernardo Avenue",
    ).replace(
      "Actions on a pickleball court project covering preliminary study, design and construction",
      "Actions on a pickleball court project covering preliminary study, design, and construction",
    ).replace(
      /^Proposed ordinance to raise the city's Transient Occupancy \(hotel\) Tax rate to (\d+(?:\.\d+)?%), alongside (park fee studies, a park project list, and park fees)\.?$/,
      "A proposed ordinance would raise the city's hotel tax (Transient Occupancy Tax) to $1. A separate agenda item covers $2.",
    ).replace(/a pickleball court preliminary study, design and construction \(Project (\d+-\d+)\)/,
      "the preliminary study, design, and construction phases of the pickleball court project ($1)");
  }
  if (options?.cityId === "palo-alto" && typeof copy === "string") {
    copy = copy.replace("Park Boulevard property purchases: Council is asked", "Park Boulevard property purchases: The Council is asked")
      .replace("new antennas, pole extensions and related equipment", "new antennas, pole extensions, and related equipment")
      .replace("year-end FY 2026 budget changes and FY 2027 changes", "year-end FY 2026 budget changes, and FY 2027 changes")
      .replace(
        /^Electric substation repair: Allowing the City Manager to negotiate and sign a contract of up to (\$[\d,]+(?:\.\d{2})?), with a contractor not yet chosen, to repair and refurbish voltage-regulating equipment \(an on-load tap changer\) at Adobe Creek Substation\.?$/,
        "Electric substation repair: Proposed authorization for the city manager to negotiate and sign a contract of up to $1 to repair and refurbish voltage-regulating equipment (an on-load tap changer) at Adobe Creek Substation. The contractor has yet to be chosen.",
      )
      // The Gravity Thickener Rehabilitation Project is at the regional wastewater plant.
      // https://cities-index.com/palo_alto/2026-12-14-city-council/agenda-2852.html
      .replace(/^Water treatment plant project:(?=.*\bGravity Thickener Rehabilitation Project\b)/, "Wastewater treatment plant project:")
      .replace(
        /(construction management contract for the Gravity Thickener Rehabilitation Project, for a total of \$[\d,]+, and extending )it(?= to )/,
        "$1the contract",
      )
      .replace(
        // Item 18 above. Handle both the generated topic and previously edited copies.
        /^(?:Authorization|The agenda lists a request for authorization) to negotiate and execute a purchase agreement for 1900 Embarcadero Road (?:for|at) (\$[\d,]+ plus typical closing costs)(?:, for the new Laboratory and Environmental Services Building, with a Wastewater Treatment Fund budget amendment|\. The proposed purchase is for the new Laboratory and Environmental Services Building\. The item also includes a Wastewater Treatment Fund budget amendment)\.$/,
        "City staff sought authority to negotiate and sign an agreement to buy the office building at 1900 Embarcadero Road for $1. " +
          "The proposed Wastewater Treatment Fund amendment would increase the budget for the New Laboratory and Environmental Services Building project to help pay for the purchase.",
      )
      .replace(
        // The refreshed item puts the project next to the price. It names the budget line.
        /^Property purchase: the council is asked to authorize a purchase agreement for 1900 Embarcadero Road at (\$[\d,]+ plus typical closing costs), for the New Laboratory and Environmental Services Building project, with a related FY 2027 budget change in the Wastewater Treatment Fund\.?$/i,
        "Staff asked the council for authority to negotiate and sign an agreement to buy the office building at 1900 Embarcadero Road for $1. " +
          "The offices would house wastewater treatment plant staff. To help pay for the purchase, the proposed FY 2027 Wastewater Treatment Fund amendment would add money to the New Laboratory and Environmental Services Building project.",
      )
      .replace(/a five-year, not-to-exceed (\$[\d,]+) tree pruning and removal contract with West Coast Arborists, Inc\./,
        "a five-year contract of up to $1 with West Coast Arborists, Inc., for tree pruning and removal")
      .replace("with public comment on the one case.", "with public comment on the case.")
      .replace(
        // December 14, item 19 allows amending or ending the contract. Staff also discussed switching providers.
        // https://cities-index.com/palo_alto/2026-12-14-city-council/agenda-2852.html
        "License plate cameras: the council will discuss a report from the city's Independent Police Auditor on Automated License Plate Recognition technology and may direct staff to amend or end the contract with Flock Safety or an alternate provider.",
        "License plate cameras: the agenda called for reviewing the independent police auditor's report and considering whether to amend the Flock Safety contract, end it, or switch providers.",
      )
      .replace("or an alternate provider; staff presentation and public comment are listed.",
        "or an alternate provider. The agenda lists a staff presentation and public comment.")
      .replace(
        /^Wireless equipment appeal: a quasi-judicial appeal of the Director's approval of two wireless facilities adding (.+), with public comment listed\.$/,
        "The council agenda lists a quasi-judicial appeal of the Director's approval of two wireless facilities, with public comment. The facilities would add $1.",
      )
      .replace("authorize the City Manager or designee to sign related documents", "authorize the City Manager or a designee to sign related documents")
      .replace("on city-owned parking lot Lot T,", "on Lot T, a city-owned parking lot,")
      .replace("prohibit use of city-owned or controlled property", "prohibit the use of city-owned or city-controlled property")
      .replace("or operation bases for civil immigration enforcement", "or bases of operations for civil immigration enforcement")
      .replace(
        /a temporary ordinance putting new state laws taking effect (\w+ \d{1,2}, \d{4}), into place\./,
        "a temporary ordinance to implement new state laws that take effect $1.",
      );
  }
  if (options?.cityId === "saratoga" && typeof copy === "string") {
    copy = copy.replace(/^Animal services contract: Council is asked to /, "Animal services contract: The Council is asked to ")
      .replace("(funded by American Rescue Plan Act money)", "(funded through the American Rescue Plan Act)")
      .replace("Development Impact Fee (AB1600)", "Development Impact Fee (AB 1600)")
      .replace("authorize recording a completion notice", "authorize the recording of a completion notice")
      .replace(
        /(would each pay the city \$[\d,]+ in FY \d{4}-\d{2}), increasing (\d+(?:\.\d+)?% a year through FY \d{4}-\d{2})\./,
        "$1, with payments rising $2.",
      )
      .replace("A resolution would grant final map approval for", "A resolution would approve the final map for")
      .replace(/^(General business: a resolution setting City Council assignments for calendar year \d{4}), and a proposal to move /,
        "$1 and a proposal to move ")
      .replace("a resolution for final map approval of a parcel map creating", "a resolution to approve the final parcel map creating")
      .replace(/(the Saratoga Union School District would each pay the City \$[\d,]+ in FY \d{4}-\d{2}), rising ([\d.]+% per year through FY \d{4}-\d{2})\./,
        "$1. Each district's contribution would rise $2.")
      .replace("continue with San Jose Animal Care and Services, or to give notice",
        "continue with San Jose Animal Care and Services or give notice")
      .replace(/and either sign with (the County of Santa Clara Consumer and Environmental Protection Agency \([^)]*\)) or another provider\./,
        "and sign either with $1 or with another provider.")
      .replace(/12991 Pierce Road, a ([\d.]+)-acre site, to be divided into ([^.]+)\./,
        "12991 Pierce Road. The proposal would divide the $1-acre site into $2.")
      .replace(/enter an agreement with Axon for automatic license plate reader technology, not to exceed (\$[\d,.]+) from 1\/01\/2027 to 11\/30\/2031,/,
        "enter into an agreement with Axon for automatic license plate reader technology, with a spending cap of $1 for the term from January 1, 2027, to November 30, 2031,")
      .replace(
        /(Axon for automatic license plate reader technology), with a spending cap of (\$[\d,.]+) for the term (from \w+ \d{1,2}, \d{4}, to \w+ \d{1,2}, \d{4}), (pending County approval of [^.]+), and to adopt an updated ALPR policy\./,
        "$1, $4. The proposed Axon agreement would run $3, with a spending cap of $2. The Council is also asked to adopt an updated ALPR policy.",
      )
      .replace(
        /^License plate reader cameras: (?:The )?Council is asked to authorize the City Manager to sign an agreement with Axon for up to (\$[\d,.]+), running 1\/01\/2027 through 11\/30\/2031, (pending County approval of [^.]+), and to adopt an updated ALPR policy\./,
        "License plate reader cameras: The Council is asked to authorize the City Manager to sign an agreement with Axon, $2. The proposed Axon agreement would run from January 1, 2027, through November 30, 2031, with a spending cap of $1. The Council is also asked to adopt an updated policy on automatic license plate readers.",
      );
  }
  if (options?.cityId === "saratoga" && copy === "Public hearing on an appeal of the Planning Commission's denial of a 69-unit project at 14076 Quito Road (55 townhome/condominium units plus 14 attached affordable accessory dwelling units on a 3.85-acre site split into 14 lots); staff recommended upholding the appeal and conditionally approving the project") {
    copy = "The agenda listed a public hearing on the appeal of the Planning Commission's denial of a 69-unit project at 14076 Quito Road. The project would split the 3.85-acre site into 14 lots and add 55 townhome or condominium units and 14 attached affordable accessory dwelling units. Staff recommended upholding the appeal and conditionally approving the project.";
  }
  if (options?.cityId === "saratoga" && copy === (
    "The Council was scheduled to give direction on animal control services: continue with San Jose Animal Care and Services, " +
    "or send a notice of non-renewal by December 31, 2026, and move to the County's Consumer and Environmental " +
    "Protection Agency ($253,405 for FY 2027-28) or another provider. A third option listed was to give notice of " +
    "non-renewal and work with the County on a revised scope before signing."
  )) {
    copy = "The Council was scheduled to consider three options for animal control services. One option was to continue with " +
      "San Jose Animal Care and Services. Another was to give notice of non-renewal by December 31, 2026, and move to the county's " +
      "Consumer and Environmental Protection Agency ($253,405 for FY 2027-28) or another provider. A third was to give " +
      "notice of non-renewal and work with the county on a revised scope before signing.";
  }
  if (options?.cityId === "santa-clara" && typeof copy === "string") {
    copy = copy.replace(
      "Library design: The Council will consider three agreements with ABA Studios, Group 4 Architecture, and Noll & Tam Architects for library facility design services, capped at $1.5 million combined.",
      "Library design: The council will consider library facility design agreements with ABA Studios, Group 4 Architecture, and Noll & Tam Architects. The three agreements have a combined cap of $1.5 million.",
    ).replace("at 400 Saratoga Avenue, which also involves reconfiguring the existing",
      "at 400 Saratoga Avenue. The project also involves reconfiguring the existing")
      .replace(
        /, with the owner, (\d+ Patrick Henry, LLC), as the other negotiating party\.$/,
        ". The other negotiating party is the owner, $1.",
      )
      .replace(
        // Dec. 15, item 26-1247 lists a conference with the city's negotiators.
        // The LLC is the other negotiating party. The agenda does not list it as attending.
        // https://www.docketcity.com/ca/santa-clara/meeting/531312
        /^Closed session \(listed for (\d{1,2}:\d{2} [AP]M)\): City negotiators will confer on the possible purchase of (a [\d.]+-acre property at \d+ Patrick Henry Drive) with the owner, (\d+ Patrick Henry, LLC); the agenda lists price, payment terms and related provisions as under negotiation\.$/,
        "The agenda lists a $1 closed session on the possible purchase of $2. The council would confer with city negotiators on price, payment terms, and related provisions. The owner is $3.",
      )
      .replace(
        /^(The agenda lists a \d{1,2}:\d{2} [AP]M closed session on the possible purchase of a [\d.]+-acre property at \d+ Patrick Henry Drive\.) City negotiators will confer with the owner, (\d+ Patrick Henry, LLC), on price, payment terms, and related provisions\.$/,
        "$1 The council would confer with city negotiators on price, payment terms, and related provisions. The owner is $2.",
      )
      .replace(
        /^Proposed amendment to the (Stadium Lease with Forty Niners SC Stadium Company LLC) that would extend (the Stadium Authority's deadline to decide whether to exercise its 'put right') \(assigning certain rights and responsibilities, including (non-NFL event season stadium operations and funding for required capital improvements), to StadCo\) (from \w+ \d{1,2}, \d{4}, to \w+ \d{1,2}, \d{4})\.$/,
        "A proposed amendment to the $1 would extend $2 $4. Exercising that right would assign certain rights and responsibilities to StadCo, including $3.",
      )
      .replace(/^Closed session at (\d{1,2}:\d{2} [AP]M): City negotiators \((City Manager [^,]+, Assistant City Manager [^,]+, Parks & Recreation Director [^,]+), (City Attorney [^,]+), assisted by CBRE\) are listed to confer on purchasing (a [\d.]+-acre property at \d+ Patrick Henry Drive); the other negotiating party is (\d+ Patrick Henry, LLC), the owner\.$/,
        "The agenda lists a $1 closed session for city negotiators to discuss the possible purchase of $4. The negotiators are $2, and $3, with assistance from CBRE. The other negotiating party is the owner, $5.")
      .replace(/^Item 6: Proposed amendment to the (Stadium Lease with Forty Niners SC Stadium Company LLC \(StadCo\)) to extend the Stadium Authority's deadline for deciding whether to exercise its "put right" (from \w+ \d{1,2}, \d{4}, to \w+ \d{1,2}, \d{4})\. The put right would assign certain Authority rights and responsibilities to StadCo, including non-NFL-season stadium operations and funding for required capital improvements\.$/,
        'Item 6 proposes amending the $1 to extend the Stadium Authority\'s deadline $2. By that date, the authority would have to decide whether to exercise its "put right" to assign certain rights and responsibilities to StadCo, including stadium operations outside the NFL season and funding for required capital improvements.')
      .replace(/^Item 8: A written request from Mayor Hardy to place a future agenda item considering a (\d+-day interim moratorium on new data center development in Santa Clara)\./,
        "In item 8, Mayor Hardy asks in writing that a future agenda include discussion of a $1.")
      .replace(/a not-to-exceed (\$[\d,.]+ million) authorization for IT purchases\b/,
        "authorization for up to $1 in IT purchases")
      .replace(
        /^Stadium lease: A proposed amendment would move the Stadium Authority's deadline (from [A-Z][a-z]+ \d{1,2} to [A-Z][a-z]+ \d{1,2}, \d{4}), to decide whether to shift certain duties to the 49ers' stadium company, including (.+)\.$/,
        "Stadium lease: A proposed amendment would move the Stadium Authority's decision deadline $1. The authority would decide whether to shift certain duties to the 49ers' stadium company. Those duties include $2.",
      )
      .replace("Levi's Stadium, the 49ers training facility and two parking lots",
        "Levi's Stadium, the 49ers' training facility, and two parking lots")
      .replace(
        /^Closed session at (\d{1,2}:\d{2} [AP]M): city negotiators \((City Manager, Assistant City Manager, Parks & Recreation Director), (City Attorney, assisted by CBRE, Inc\.)\) will confer on the possible purchase of (a [\d.]+-acre property at \d+ Patrick Henry Drive); the other negotiating party is (\d+ Patrick Henry, LLC) \(Owner\), and the discussion covers price, payment terms, and related provisions\.?$/,
        "At the $1 closed session, city negotiators (the $2, and $3) will confer on the possible purchase of $4. " +
          "The other negotiating party is the owner, $5. The discussion covers price, payment terms, and related provisions.",
      )
      .replace(
        /^Emergency ordinance for consideration to set a temporary moratorium on detention centers in Santa Clara; separately, a request from Mayor Hardy to place a future agenda item on a possible (\d+-day interim moratorium on new data center development)\.?$/,
        "A proposed emergency ordinance would set a temporary moratorium on detention centers in Santa Clara. " +
          "Separately, Mayor Hardy asked that a future agenda include a possible $1.",
      )
      .replace("Emergency ordinance for consideration to establish a temporary moratorium on detention centers in Santa Clara.",
        "A proposed emergency ordinance would establish a temporary moratorium on detention centers in Santa Clara.")
      .replace(/^Council member request from Mayor Hardy to place on a future agenda a discussion of /,
        "Mayor Hardy asked that a future agenda include a discussion of ")
      .replace(/a (\$[\d,]+) not-to-exceed ((?:paving )?contract) with Silicon Valley Paving/,
        "a $2 of up to $1 with Silicon Valley Paving")
      .replace(/Mission City Memorial Park pathway rehabilitation, (three library design services agreements \([^)]+\) totaling up to \$[\d,]+) combined, and a one-year extension of agreements with Habitat for Humanity/,
        "Mission City Memorial Park pathway rehabilitation and $1. The consent calendar also includes a one-year extension of agreements with Habitat for Humanity")
      .replace("the Icheon and Izumo delegation trips, and a commendation", "the Icheon and Izumo delegation trips and a commendation")
      .replace(/on her retirement; the agenda also lists a Measure I funded Public Works Program update for Fall (\d{4})\.?$/,
        "on her retirement. The agenda also lists a fall $1 update on the Public Works Program funded by Measure I.")
      .replace(/(an affordable homeownership project at 3575 De La Cruz Boulevard)$/, "$1.")
      .replace(/^Stadium Lease amendment for consideration: extend (from \w+ \d{1,2}, \d{4}, to \w+ \d{1,2}, \d{4}), the deadline for the Stadium Authority to decide whether to exercise its 'put right' to assign certain rights and responsibilities \(including non-NFL-season stadium operations and required capital improvements funding\) to the Forty Niners SC Stadium Company LLC\.?$/,
        "A proposed stadium lease amendment would move the Stadium Authority's deadline $1. By that date, the authority would have to decide whether to exercise its 'put right' to assign certain rights and responsibilities to the Forty Niners SC Stadium Company LLC, including stadium operations outside the NFL season and funding for required capital improvements.")
      // Item 6 specifies stadium operations during the non-NFL event season.
      // https://cities-index.com/santa_clara/2026-12-15-city-council-and-authorities-concurrent/agenda.html
      // https://www.santaclaraca.gov/our-city/departments-g-z/water-sewer-utilities/nonfunctional-turf
      .replace("stadium operations outside the NFL season and funding for required capital improvements",
        "stadium operations during the non-NFL event season and funding for required capital improvements")
      .replace(/Assembly Bill 1572, the non-?functional turf ban\b/i,
        "Assembly Bill 1572, which restricts irrigation of nonfunctional turf with drinking water")
      .replace("not-to-exceed cap across three Levi's Stadium inspection and materials-testing agreements",
        "cap across three Levi's Stadium inspection and materials-testing agreements")
      .replace(
        /^Councilmember Park's request to place a future discussion on the agenda about providing a winter ice skating rink in Santa Clara, along with the (FY \d{4}\/\d{2}) budget year-end report and related budget amendments\.?$/,
        "The agenda lists Councilmember Park's request for a future discussion about providing a winter ice skating rink in Santa Clara. " +
          "It also lists the $1 year-end budget report and related budget amendments.",
      );
  }
  // The April 21 staff report names the curb, gutter and sidewalk project
  // whose abbreviated title came through the November 17 agenda extract.
  // https://meetings.municode.com/adaHtmlDocument/index?cc=LOSGATOS&ip=True&me=3423e578564544c4b346a056e5fd6d16
  if (options?.cityId === "los-gatos" && typeof copy === "string") {
    copy = copy.replace(/\b2026 Annual Curb project\b/i, "2026 Annual Curb, Gutter, and Sidewalk Maintenance Project")
      .replace("The agenda listed an ordinance amending Chapter 29 (Zoning Regulations) of the Town Code for adoption.",
        "The agenda listed adoption of an ordinance amending Chapter 29 (Zoning Regulations) of the Town Code.")
      .replace("The agenda listed authorizing a Certificate of Acceptance and Notice of Completion for the ",
        "The agenda listed a request to authorize a Certificate of Acceptance and Notice of Completion for the ")
      .replace(", and the Town Manager's authority to execute a certificate of acceptance and notice of completion for another project.",
        ". It also listed a request to authorize the Town Manager to execute a certificate of acceptance and notice of completion for another project.");
  }
  // Milpitas's December 3 agenda, item C11, gives separate effective dates
  // for elected officials' pay and the replacement citywide salary table.
  // https://milpitasca.portal.civicclerk.com/event/3086/files
  if (options?.cityId === "milpitas" && typeof copy === "string") {
    copy = copy.replace(
      "Community Center roof: whether to continue emergency action after temporary repairs were ordered November 17, plus a roof renovation contract with Straight Edge Roofing and a budget transfer",
      "Community Center roof: The council will consider whether to continue emergency action after temporary repairs were ordered on November 17. The agenda also lists a roof renovation contract with Straight Edge Roofing and a budget transfer.",
    ).replace(
      "Mayor and Council salaries and employee benefits: the Council is asked to implement the Mayor and Council salaries set by Ordinance No. 128.13 through an amended job classification and salary table, effective December 8, 2026.",
      "Under a resolution on the agenda, the salaries set by Ordinance No. 128.13 for the mayor and City Council would take effect on December 8, 2026. The amended citywide salary table would take effect December 27, 2026.",
    ).replace(/Separate travel requests are also listed: Mayor Montano to (.+?), and Mayor Montano, Councilmember Lam, and City Manager Hopkins to /,
      "The agenda lists a separate travel request for Mayor Montano to attend $1. A second request is for Mayor Montano, Councilmember Lam, and City Manager Hopkins to attend ")
      .replace(/^(Sports Center bleachers|Community Center roof|City finances|Commission appointments|Arts grant): the (Council|City Manager) /,
        "$1: The $2 ")
      .replace("vote on whether to continue the emergency action (requires a four-fifths vote),",
        "vote on whether to continue the emergency action (a four-fifths vote is required),")
      .replace(
        /^(Community Center roof: The Council is asked to receive the City Manager's report on the emergency temporary repair ordered \w+ \d{1,2}, \d{4}), vote on whether to continue the emergency action \(a four-fifths vote is required\), and approve a construction contract with Straight Edge Roofing, Inc\. and a budget transfer for the roof renovation\.?$/,
        "$1, and vote on whether to continue the emergency action. A four-fifths vote is required. " +
          "The Council is also asked to approve a construction contract with Straight Edge Roofing, Inc., and a budget transfer for the roof renovation.",
      )
      .replace("recommended appointments go to the Council for approval", "recommended appointments go to the council for approval")
      .replace(/^Sports Center bleacher replacement and accessibility \(ADA\) improvements:/,
        "Sports Center bleacher replacement and ADA upgrades:")
      .replace("Pulte Home Company, LLC for 1355 California Circle, and a", "Pulte Home Company, LLC, for 1355 California Circle and a")
      .replace(/(reports on the emergency repair ordered \w+ \d{1,2}, \d{4}), and the Council is asked to vote/,
        "$1. The Council is asked to vote")
      .replace("(Calaveras Boulevard widening, Transit Area Specific Plan, and storm drainage), and to receive a report",
        "(Calaveras Boulevard widening, Transit Area Specific Plan, and storm drainage). The Council is also asked to receive a report")
      .replace(/(a separate five-year agreement with Badger Meter, Inc\. for water meters, parts, software, accessories, and services) running ([^.]+)\.$/,
        "$1. The Badger Meter agreement would run from $2.")
      .replace(
        "declaring the final results of the candidate and ballot measure election.",
        "declaring the final results for candidates and ballot measures.",
      )
      .replace(
        /^Swearing-in: A ceremonial swearing-in is listed for (.+?)\. The agenda notes the Council will take a short recess to reorganize\.$/,
        "Swearing-in: The agenda lists ceremonial oaths of office for $1. It also notes a short recess for the council to reorganize.",
      );
  }
  // San José agenda item ROGC 26-404 names District 1 and Councilmember Kamei.
  // https://sanjose.legistar.com/LegislationDetail.aspx?GUID=944C7922-21AF-4970-8270-CDE7733FDE83&ID=8321451
  if (options?.cityId === "san-jose" && typeof copy === "string") {
    copy = copy.replace(
      "Homelessness: extending the city's declared local emergency over the homeless shelter crisis, " +
        "listed on the consent calendar for approval without separate discussion unless a councilmember requests it",
      "Homelessness: The consent calendar lists an extension of the city's declared local emergency over the homeless shelter crisis. " +
        "The item can be approved without separate discussion unless a councilmember asks to discuss it.",
    ).replace(
      /^Downtown Office Leasing Incentive Program Extension and Expansion \(Item (\d+\.\d+)\); the Mobilehome Replacement Pilot Program \(Item (\d+\.\d+)\) is deferred to (\d{1,2}\/\d{1,2}\/\d{4}) per the Administration\.?$/,
      "Item $1 proposes extending and expanding the Downtown Office Leasing Incentive Program. " +
        "According to the administration, Item $2 on the Mobilehome Replacement Pilot Program is deferred until $3.",
    );
    copy = copy.replace(
      /^Downtown Office Leasing Incentive Program: an item to extend and expand the program \(item (\d+\.\d+)\); the (Mobilehome Replacement Pilot Program \(item \d+\.\d+\) is deferred to \w+ \d{1,2}, \d{4}, at the Administration's request)\.?$/,
      "Item $1 proposes extending and expanding the Downtown Office Leasing Incentive Program. The $2.",
    ).replace(
      /^Ceremonial items: commendations for the Association of Indo Americans, the Willow Glen High School football team \(first San José high school to win a state football championship\), and History San José, plus a special presentation to (San José Public Library Literacy and Reading Programs|the San José Public Library's literacy and reading programs)\.?$/,
      "The agenda lists commendations for the Association of Indo Americans, the football team at Willow Glen High School " +
        "(the first San José high school to win a state football championship), and History San José. " +
        "It also lists a special presentation to $1.",
    ).replace(
      "the football team at Willow Glen High School (the first San José high school to win a state football championship)",
      "the Willow Glen High School football team (the first from a San José high school to win a state football championship)",
    ).replace(
      /^San José Diridon to Airport Connector Phase (\d+) Update \(Item (\d+\.\d+)\), along with a verbal City Manager report and a Labor Negotiations Update \(Items (\d+\.\d+) and (\d+\.\d+)\)\.?$/,
      "The agenda lists a Phase $1 update on the San José Diridon to Airport Connector (Item $2). " +
        "Items $3 and $4 cover an oral report from the city manager and an update on labor negotiations.",
    ).replace(
      /^General Plan first review cycle for (\d{4}): General Plan amendment hearings for (.+?), plus a consent land-use item on a detachment of property near (.+?)\.?$/,
      "The first General Plan review cycle for $1 includes amendment hearings for $2. " +
        "A land-use item on the consent calendar concerns the detachment of property near $3.",
    ).replace(
      /^Land use items: General Plan amendments, rezonings and permits for properties at (.+?), plus a consent-calendar detachment of land near (.+?)\.?$/,
      "Land use items include General Plan amendments, rezonings, and permits for properties at $1. " +
        "The consent calendar also lists the detachment of land near $2.",
    ).replace(
      /^San José Diridon to Airport Connector Phase (\d+) update \(item ([\d.]+)\), along with a labor negotiations update \(item ([\d.]+)\) and a verbal report from City Manager ([^()]+) \(item ([\d.]+)\)$/,
      "The agenda lists a Phase $1 update on the San José Diridon to Airport Connector (item $2), " +
        "an update on labor negotiations (item $3), and an oral report from City Manager $4 (item $5).",
    ).replace("Emory Street (The Alameda corner)", "Emory Street (at the corner of The Alameda)");
    copy = copy.replace(
      "hearings on proposals at Emory Street and The Alameda, 974 South 12th Street (including demolition of a duplex), and 1030/1038 McKendrie Street",
      "hearings on proposals at Emory Street and The Alameda, at 974 South 12th Street (including demolition of a duplex), and at 1030 and 1038 McKendrie Street",
    );
    if (/\bHoliday Children Book Drive\b/i.test(copy)) {
      copy = copy.replace(/\bDistrict 11\b(?= \(Kamei\))/i, "District 1")
        .replace(", plus retroactive approval and approval of various events sponsored by Council District 6 (Mulcahy).",
          ". It also listed several events sponsored by Council District 6 (Mulcahy) for approval, some retroactively.")
        .replace(/^Council District 6 \(Mulcahy\) had an item seeking retroactive approval and approval of various council-sponsored events, and District 1 \(Kamei\) had an item seeking approval of a proclamation and a Holiday Children Book Drive event\.?$/,
          "Council District 6 (Mulcahy) sought approval for several council-sponsored events, including retroactive approval for some. District 1 (Kamei) sought approval for the Holiday Children Book Drive and its proclamation.");
    }
    copy = copy.replace(/^Consent calendar \(routine items adopted together unless a councilmember pulls one\): includes amendments to/,
      "The consent calendar (routine items adopted together unless a councilmember pulls one) includes amendments to")
      .replace(/^Consent calendar \(items (\d+\.\d+–\d+\.\d+)\) lists routine business for a single vote, including /,
        "The consent calendar (items $1) lists routine business for a single vote, including ")
      .replace(/^(The consent calendar .* and the \w+ \d{1,2}, \d{4}, election results)$/, "$1.")
      .replace("a Computer Aided Dispatch system agreement, tenant legal services agreements, and extensions of local emergency declarations",
        "a Computer Aided Dispatch system agreement, and tenant legal services agreements. It also lists extensions of local emergency declarations")
      .replace("the homeless shelter crisis; also lists two legal settlements", "the homeless shelter crisis, along with two legal settlements")
      .replace(/(two legal settlements \(Villanueva-Galvez v\. City of San José and the class action Duban v\. City of San José\))$/, "$1.");
    copy = copy.replace(
      /^Homelessness and housing: Items include (endorsing .+?), actions on affordable housing at /,
      "Homelessness and housing items include $1, taking action on affordable housing at ",
    ).replace(
      /^Closed session at (\d{1,2}:\d{2} a\.m\.) begins in open session with a labor negotiations update \(Item ([\d.]+)\), then adjourns to a closed session; the regular session starts at (\d{1,2}:\d{2} p\.m\.) and the evening session at (\d{1,2}:\d{2} p\.m\.) \(or after all afternoon items are heard, whichever is later\)\.?$/,
      "The council meets in open session at $1 for a labor negotiations update (Item $2), then adjourns to closed session. " +
        "The regular session starts at $3 The evening session starts at $4 or after all afternoon items are heard, whichever is later.",
    ).replace(/^(Council District 9 \(Foley\) and District 7 \(Doan\) each had an item seeking retroactive approval of a Senior Symposium and a bus visit to the Vietnam Traveling Memorial Wall, respectively, as council-sponsored events using city funds and donated materials and services)$/,
      "$1.");
  }
  // Finish declarative topic sentences, leaving agenda-title fragments alone.
  // Never append punctuation to a URL or email address.
  if (typeof copy !== "string"
    || !/^(?:The (?:agenda|consent calendar) (?:also )?(?:listed|included)\b|A (?:revised [^.!?]+|Council request|proclamation [^.!?]+) was listed\b)/i.test(copy)
    || /[.!?]["')\]]*$/.test(copy)
    || /[;:,—–-]\s*$/.test(copy)
    || /https?:\/\/\S+$|\b[\w.+-]+@[\w.-]+$/.test(copy)) return copy;
  return `${copy}.`;
}
