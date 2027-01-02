// ---------------------------------------------------------------------------
// South Bay Signal — Development Tracker
// Curated major development projects across the South Bay
// See each project's source note for the public record and timeline.
// ---------------------------------------------------------------------------

export type DevStatus =
  | "proposed"
  | "approved"
  | "under-construction"
  | "opening-soon"
  | "completed"
  | "on-hold";

export type DevCategory =
  | "transit"
  | "tech-campus"
  | "mixed-use"
  | "housing"
  | "retail"
  | "civic"
  | "infrastructure";

export interface DevProject {
  id: string;
  name: string;
  city: string;        // display name
  cityId: string;      // matches City type
  category: DevCategory;
  // For an area plan, "approved" means the city adopted the plan. Individual
  // sites can be at different stages of permitting and construction.
  status: DevStatus;
  description: string;
  scale?: string;      // "7.3M sq ft", "4,000+ units", "$4.5B"
  // For an individual project, verify who is developing it and label any
  // applicant-only attribution. For an area plan, identify the planning agency
  // and distinguish it from site developers.
  developer?: string;
  // Use a sourced near-term milestone or confirmed status; omit guessed dates.
  // Projects with 2030s+ or open-ended long-term delivery do not belong here.
  timeline?: string;
  featured?: boolean;
  sourceNote?: string; // brief context on data source
}

// ── Status display config ───────────────────────────────────────────────────

export const STATUS_CONFIG: Record<
  DevStatus,
  { label: string; color: string; bg: string }
> = {
  proposed:           { label: "Proposed",          color: "#6b7280", bg: "#f3f4f6" },
  approved:           { label: "Approved",           color: "#1d4ed8", bg: "#eff6ff" },
  "under-construction": { label: "Under Construction", color: "#b45309", bg: "#fffbeb" },
  "opening-soon":     { label: "Opening Soon",       color: "#15803d", bg: "#f0fdf4" },
  completed:          { label: "Completed",          color: "#065f46", bg: "#ecfdf5" },
  "on-hold":          { label: "On Hold",            color: "#9ca3af", bg: "#f9fafb" },
};

export const CATEGORY_LABELS: Record<DevCategory, string> = {
  transit:      "Transit",
  "tech-campus": "Tech Campus",
  "mixed-use":  "Mixed-Use",
  housing:      "Housing",
  retail:       "Retail",
  civic:        "Civic",
  infrastructure: "Infrastructure",
};

// ── Projects ────────────────────────────────────────────────────────────────
//
// The section headers below are navigation aids only and drift as projects
// change state (Google Downtown West sits under "UNDER CONSTRUCTION" but is
// on-hold). The `status` field is authoritative — it drives STATUS_CONFIG and
// DEV_PULSE. Update `status` when a project moves; don't trust the header.

export const DEV_PROJECTS: DevProject[] = [

  // ── OPENING SOON ────────────────────────────────────────────────────────

  {
    id: "related-santa-clara",
    name: "Related Santa Clara",
    city: "Santa Clara",
    cityId: "santa-clara",
    category: "mixed-use",
    status: "approved",
    description:
      "Previously called CityPlace Santa Clara, the planned development next to Levi's Stadium includes housing, offices, hotels, retail, and entertainment. Santa Clara approved the project in June 2016. San José challenged the environmental review, and the cities reached a settlement in January 2018. A September 2025 amendment allows light industry, including data centers, as an alternative to the offices planned on two eastern parcels.",
    scale: "240-acre mixed-use site",
    developer: "Related Companies",
    timeline: "TBD",
    featured: false,
    sourceNote: "City of Santa Clara project record: https://www.santaclaraca.gov/Home/Components/BusinessDirectory/BusinessDirectory/216/2495. Joint settlement announcement: https://www.santaclaraca.gov/Home/Components/News/News/36280/3171. The City Council adopted Ordinance 2078 on September 16, 2025, implementing the optional land-use amendment for parcels 1 and 2: https://santaclara.legistar.com/LegislationDetail.aspx?FullText=1&GUID=815DA1DE-4859-4DC1-A0BC-8665B7568F3B&ID=7660315&Options=&Search=",
  },

  // ── UNDER CONSTRUCTION ──────────────────────────────────────────────────

  {
    id: "google-downtown-west",
    name: "Google Downtown West",
    city: "San José",
    cityId: "san-jose",
    category: "mixed-use",
    status: "on-hold",
    description:
      "The San José City Council approved Google's roughly 80-acre mixed-use district next to Diridon Station in 2021. The approval allows up to 7.3 million square feet of office space and 5,900 homes, plus parks and retail. Google's plan calls for up to 4,000 homes. Google and Lendlease ended their development partnership in 2023, and the project is on hold. Under the development agreement, Google can meet a ten-year milestone by substantially completing at least 2 million gross square feet of office space and making all associated payments and contributions, including community benefits. By providing the benefits tied to 2 million gross square feet, Google can also meet the milestone without building the offices. If Google builds only part of that space, it can meet the milestone by providing the benefits tied to the rest.",
    scale: "Up to 7.3M sq ft of offices and 5,900 homes allowed",
    developer: "Google (Lendlease partnership ended 2023)",
    timeline: "Entitled in 2021. Project on hold.",
    featured: true,
    sourceNote: "San José's project page gives the planned and permitted housing figures at https://www.sanjoseca.gov/your-government/departments-offices/planning-building-code-enforcement/planning-division/major-development-projects/downtown-west-mixed-use-plan. Google's project FAQ gives the 4,000-home proposal at https://realestate.withgoogle.com/sanjose/faq/. Development Agreement §§ 1.117 and 2.2 define the ten-year obligation and possible extensions at https://www.sanjoseca.gov/home/showpublisheddocument/77459/637680918932500000. Lendlease announced the end of the partnership at https://www.lendlease.com/siteassets/lendlease/shared/investor-centre/announcements/asx/2023/11/2635882.pdf.",
  },

  {
    id: "milpitas-transit-district",
    name: "Milpitas Metro Specific Plan",
    city: "Milpitas",
    cityId: "milpitas",
    category: "housing",
    status: "approved",
    description:
      "The city's Metro Specific Plan guides development near the Milpitas BART station. Homes have been built and shops have opened in the area. In December 2026, the VTA Board selected Affirmed Housing Group for exclusive negotiations on VTA's 1.7-acre parcel beside the transit center. The developer proposes a senior center and 314 homes for families and seniors.",
    developer: "City of Milpitas (plan) and individual project developers",
    timeline: "Metro Specific Plan adopted February 2023. VTA selected a developer for station-parcel negotiations in December 2026.",
    featured: false,
    sourceNote: "See the city's adopted plan at https://www.milpitas.gov/371/Milpitas-Metro-Specific-Plan. VTA's December 3 board record and proposal comparison cover the separate station parcel: https://santaclaravta.iqm2.com/Citizens/Detail_Meeting.aspx?ID=4561 and https://santaclaravta.iqm2.com/Citizens/FileOpen.aspx?Type=4&ID=15281&MeetingID=4561. VTA's consultant described the selection on December 14: https://www.epsys.com/news-insights/eps-helps-vta-advance-employee-housing-preference-policy-and-milpitas-transit-center-tod.",
  },

  {
    id: "campbell-downtown-infill",
    name: "600 East Campbell Avenue Mixed-Use Development",
    city: "Campbell",
    cityId: "campbell",
    category: "mixed-use",
    status: "approved",
    description:
      "In February 2026, the Planning Commission approved a development with 90 homes and about 5,000 square feet of ground-floor retail at 600 E. Campbell Ave. The approval includes an option for up to 120 homes under the city's density bonus program.",
    developer: "Cresleigh Homes (applicant)",
    featured: false,
    sourceNote: "The February 10 Planning Commission minutes name Cresleigh Homes as the applicant and record approval at 600 E. Campbell Ave. (PLN-2025-3): https://www.campbellca.gov/AgendaCenter/ViewFile/Agenda/_02242026-3207#page=4.",
  },

  {
    id: "downtown-campbell-market",
    name: "The Pruneyard Master Use Permit",
    city: "Campbell",
    cityId: "campbell",
    category: "retail",
    status: "approved",
    description:
      "In 2016, Campbell approved a long-term plan for improvements to The Pruneyard's offices, retail space, parking, and public areas. The city amended the master plan in 2021. On October 20, 2026, the City Council extended the deadline to obtain building permits for phases 3 and 4 to December 31, 2031.",
    scale: "27-acre shopping and office center",
    timeline: "Approved in 2016. Phase 3 and 4 permit deadlines extended in October 2026.",
    featured: false,
    sourceNote: "City of Campbell, Pruneyard Master Use Permit: https://campbellca.gov/771/Pruneyard-MUP. The October 20, 2026, City Council minutes record the extension in item 8.1, Resolution 26-13449: https://cities-index.com/campbell/2026-11-02-city-council/agenda-packet.html. The October 27 Planning Commission minutes also confirm the extension: https://campbellca.gov/AgendaCenter/ViewFile/Agenda/_11102026-3297#page=9.",
  },

  {
    id: "mineta-airport-terminal",
    name: "SJC Terminal B South Concourse Improvements",
    city: "San José",
    cityId: "san-jose",
    category: "civic",
    status: "proposed",
    description:
      "The proposal would expand the south end of Terminal B at San José Mineta International Airport, adding gates and increasing concourse capacity. The FAA issued a finding of no significant impact and a record of decision in April 2023. The City Council adopted the broader Airport Master Plan amendment in May 2026.",
    scale: "Terminal B south concourse expansion",
    developer: "City of San José",
    timeline: "FAA environmental decision in April 2023",
    featured: false,
    sourceNote: "SJC lists the May 2026 master plan amendment and the Terminal B environmental decision at https://www.flysanjose.com/environmental-planning-and-review-test.",
  },

  {
    id: "supermicro-brokaw",
    name: "Super Micro Computer Manufacturing Expansion",
    city: "San José",
    cityId: "san-jose",
    category: "tech-campus",
    status: "under-construction",
    description:
      "In March 2026, San José issued a permit to finish the shell of Supermicro's building at 688 E. Brokaw Road. The permit values the work at $72 million. Supermicro has its headquarters and manufacturing operations in San José.",
    scale: "$72M permit valuation",
    developer: "Super Micro Computer",
    timeline: "Permitted March 2026",
    featured: false,
    sourceNote: "A public permit index preserves San José permit 2026-108908-CI, issued March 23, 2026, with the scope and valuation: https://www.uspermitsearch.com/projects/san-jose/688-e-brokaw-rd-9b707709a8. Supermicro lists the address on its campus map at https://www.supermicro.com/a_images/about/map_SJ_campus.pdf.",
  },

  {
    id: "summer-hill-homes-los-gatos",
    name: "Solana at Los Gatos Lodge (SummerHill Homes)",
    city: "Los Gatos",
    cityId: "los-gatos",
    category: "housing",
    status: "under-construction",
    description:
      "SummerHill Homes is building 155 townhome-style condominiums at 50 Los Gatos-Saratoga Road, the former site of the Los Gatos Lodge. The Los Gatos Town Council approved the three-story buildings in March 2025. The project includes 26 below-market-rate homes, with 16 for low-income households and 10 for moderate-income households. Each home will have solar panels.",
    scale: "155 townhome condos (26 affordable), 8.82 acres",
    developer: "SummerHill Homes",
    timeline: "Approved March 2025. SummerHill lists the project as coming in spring 2027.",
    featured: false,
    sourceNote: "The town's SB 330 register lists the March 4, 2025, approval at https://www.losgatosca.gov/2875/Senate-Bill-SB-330. The town-posted project description gives the acreage, affordability split, and solar plans at https://www.losgatosca.gov/DocumentCenter/View/38454/Project-Description---50-Los-Gatos-Saratoga-Rd-PDF. SummerHill lists its current schedule at https://www.summerhillhomes.com/los-gatos/solana/.",
  },

  // ── APPROVED ────────────────────────────────────────────────────────────

  {
    id: "mv-east-middlefield-mixed-use",
    name: "490 East Middlefield Road Mixed-Use Development",
    city: "Mountain View",
    cityId: "mountain-view",
    category: "mixed-use",
    status: "approved",
    description:
      "The Mountain View City Council approved the development agreement for a mixed-use residential project at 490 East Middlefield Road on March 24, 2026. The project adds homes along one of Mountain View's key transit corridors, in line with the city's goals for housing near jobs and transit.",
    scale: "Residential + ground-floor uses",
    developer: "WTA Middlefield, LLC",
    timeline: "Approved March 2026",
    featured: false,
    sourceNote:
      "Mountain View City Council item 205958 names WTA Middlefield, LLC in the development agreement and records approval on March 24, 2026: https://mountainview.legistar.com/LegislationDetail.aspx?GUID=54271253-87EC-4C53-9F9E-2924DB4F7D2F&ID=7956718.",
  },

  {
    id: "algarve-apartments-san-jose",
    name: "Algarve Apartments",
    city: "San José",
    cityId: "san-jose",
    category: "housing",
    status: "under-construction",
    description:
      "Abode Housing Development is building 90 income-restricted homes and one manager's unit at 1135 East Santa Clara Street in San José. Plans for the eight-story building include 24 apartments for military veterans and permanent supportive housing for people who have experienced homelessness.",
    scale: "90 affordable homes and one manager's unit, 8 stories",
    developer: "Abode Housing Development",
    timeline: "Under construction as of November 2026",
    featured: false,
    sourceNote:
      "San José's loan commitment report lists 90 income-restricted homes and one unrestricted manager's unit on page 5. https://www.sanjoseca.gov/home/showpublisheddocument/76407/637653108202170000#page=5. California's Department of Toxic Substances Control confirmed 90 affordable homes at the groundbreaking. https://dtsc.ca.gov/2025/11/12/san-jose-celebrates-affordable-housing-on-remediated-site/. Abode lists the building height, veteran set-aside, and construction status. The state and Abode report different supportive housing counts. https://abode.org/housing-sites/algarve-community-apartments.",
  },

  {
    id: "santa-clara-station-area-plan",
    name: "Santa Clara Station Area Specific Plan",
    city: "Santa Clara",
    cityId: "santa-clara",
    category: "mixed-use",
    status: "proposed",
    description:
      "The city is drafting a plan for housing, jobs, and better walking connections around the Santa Clara Transit Station. Caltrain, Altamont Corridor Express, and VTA buses serve the station. A BART station is planned nearby.",
    scale: "244 acres around Santa Clara Transit Station",
    developer: "City of Santa Clara",
    timeline: "Public environmental scoping in June 2026",
    featured: false,
    sourceNote:
      "The city's Specific Plan page maps the 244-acre boundary and documents the June 29, 2026, public scoping meeting: https://www.santaclaraca.gov/our-city/departments-a-f/community-development/planning-division/specific-plans/santa-clara-station-focus-area-plan.",
  },

  {
    id: "berryessa-bart-transit-village",
    name: "Berryessa BART Urban Village",
    city: "San José",
    cityId: "san-jose",
    category: "housing",
    status: "approved",
    description:
      "San José adopted the Berryessa BART Urban Village Plan in June 2021. It calls for housing and commercial development across roughly 270 acres around the Berryessa/North San José BART station. Development proceeds through separate site applications.",
    scale: "5,100 additional homes in the adopted plan",
    developer: "City of San José (plan) and individual project developers",
    timeline: "Urban Village Plan adopted June 2021",
    featured: false,
    sourceNote: "The adopted Berryessa BART Urban Village Plan, Land Use chapter, page 23, allocates 5,100 new homes beyond the 1,416 already entitled or built at adoption, for a total capacity of 6,516. https://www.sanjoseca.gov/home/showpublisheddocument/75883/638411064623230000",
  },

  {
    id: "los-gatos-downtown-mixed-use",
    name: "143 and 151 East Main Street Mixed-Use Project",
    city: "Los Gatos",
    cityId: "los-gatos",
    category: "mixed-use",
    status: "approved",
    description:
      "The Los Gatos Town Council approved a four-story building at 143 and 151 East Main Street. The building will have 30 homes, including six affordable homes, and 2,416 square feet of ground-floor commercial space.",
    scale: "30 homes and 2,416 sq ft of ground-floor commercial space",
    developer: "CSPN LLC",
    timeline: "Approved May 2025",
    featured: false,
    sourceNote: "The town's Notice of Determination gives the approved scope and the May 27, 2025, decision at https://ceqanet.lci.ca.gov/2025021056/2. The town's January 21, 2026, Arts and Culture Commission staff report lists CSPN LLC as the developer at both addresses: https://mccmeetingspublic.blob.core.usgovcloudapi.net/losgatos-meet-f28db46ff93e4feb9d292b347335fa24/ITEM-Attachment-001-8abd82750a1f4a34aaf12b9ad5934023.pdf#page=1.",
  },

  {
    id: "santana-row-residential",
    name: "Santana Row Lot 12",
    city: "San José",
    cityId: "san-jose",
    category: "housing",
    status: "under-construction",
    description:
      "On Lot 12 at Santana Row, Federal Realty is constructing a six-story building with 258 apartments and parking.",
    scale: "258 apartments in one six-story building",
    developer: "Federal Realty Investment Trust",
    timeline: "Construction underway as of November 2026",
    featured: false,
    sourceNote:
      "Federal Realty's Q3 2026 supplemental filing lists Lot 12, its unit count, and its scope: https://www.sec.gov/Archives/edgar/data/34903/000003490326000054/frt-9302026xex991.htm. The Q3 investor presentation lists the 258 homes as underway: https://ir.federalrealty.com/static-files/0e0ded08-ffb1-4cb9-bddd-02121c814dcc.",
  },

  {
    id: "wolfe-rd-housing-cupertino",
    name: "Wolfe Road Housing Development",
    city: "Cupertino",
    cityId: "cupertino",
    category: "housing",
    status: "approved",
    description:
      "Cupertino's Planning Commission voted 5–0 on November 10, 2026, to approve Eden Housing's site and tree-removal permits for 251 homes at 10333 N. Wolfe Road. The plans call for 248 income-restricted homes, three units for managers, trail improvements, and the removal and replacement of 117 protected trees.",
    scale: "251 homes, including 248 planned income-restricted units",
    developer: "Eden Housing (applicant)",
    timeline: "Planning Commission approved the permits November 10, 2026",
    featured: false,
    sourceNote:
      "Cupertino Planning Commission item 2, file 26-15432. The city-posted November 10 transcript records the 5–0 vote at 1:50:02. The staff report gives the 248 income-restricted homes and three manager units. https://cupertino.legistar.com/MeetingDetail.aspx?GUID=5D8BA424-C1E8-42B2-8B92-4F9B2D819E8E&ID=1360740",
  },

  {
    id: "downtown-sunnyvale",
    name: "Sunnyvale Downtown Specific Plan",
    city: "Sunnyvale",
    cityId: "sunnyvale",
    category: "mixed-use",
    status: "approved",
    description:
      "Sunnyvale's adopted Downtown Specific Plan guides pedestrian improvements and the development of housing, offices, and retail space near the Sunnyvale Caltrain station. The Murphy Avenue pedestrian mall and Cityline developments are separate projects within the plan area. City records show that completed projects in Block 18 include homes, offices, and retail space.",
    scale: "Multiple parcels",
    developer: "City of Sunnyvale (plan) and individual project developers",
    timeline: "First adopted in 1993, with major updates in 2003 and 2020. Project stages vary by parcel.",
    featured: false,
    sourceNote:
      "Approval refers to the city plan. Staff report 23-0682 records the adoption, updates, and completed projects. The city's downtown tracker lists the status of individual projects. https://sunnyvaleca.legistar.com/LegislationDetail.aspx?FullText=1&GUID=1A4C8815-23B7-4793-8F9C-CD5D3D32915A&ID=6278496 and https://www.sunnyvale.ca.gov/business-and-development/projects-in-sunnyvale/development-projects/downtown-development",
  },

  // ── COMPLETED ───────────────────────────────────────────────────────────

  {
    id: "caltrain-electrification",
    name: "Caltrain Electrification",
    city: "Regional (San José to SF)",
    cityId: "san-jose",
    category: "transit",
    status: "completed",
    description:
      "After years of construction, Caltrain completed its electrification project and launched electric train service in late 2024. Stadler-built electric trains now serve the corridor from San Francisco to Tamien, cutting travel times and increasing capacity. Caltrain continues to operate diesel trains between San José Diridon and Gilroy.",
    scale: "51-mile electrified corridor",
    developer: "Peninsula Corridor Joint Powers Board",
    timeline: "Completed 2024",
    featured: true,
    sourceNote: "Caltrain's project report documents the 51 miles from San Francisco to Tamien, the September 21, 2024, start of full electric service, and December 20 final acceptance: https://www.caltrain.com/media/34924/download. Caltrain explains the service and capacity gains at https://www.caltrain.com/projects/electrification/project-benefits and documents the diesel South County service at https://www.caltrain.com/southcountyconnector.",
  },

  {
    id: "google-bay-view",
    name: "Google Bay View Campus",
    city: "Mountain View",
    cityId: "mountain-view",
    category: "tech-campus",
    status: "completed",
    description:
      "Google opened its Bay View campus at NASA Research Park in Mountain View in 2022. Designed with Heatherwick Studio and BIG, the all-electric campus has a dragonscale solar roof, geothermal heating and cooling, and indoor garden courts.",
    scale: "1.1M sq ft",
    developer: "Google",
    timeline: "Completed 2022",
    featured: true,
    sourceNote:
      "Google's opening announcement documents the solar roof and geothermal system: https://blog.google/company-news/inside-google/life-at-google/bay-view-campus-grand-opening/. Google Real Estate gives the campus size: https://realestate.withgoogle.com/bayview/.",
  },

  {
    id: "nvidia-voyager",
    name: "NVIDIA West Campus",
    city: "Santa Clara",
    cityId: "santa-clara",
    category: "tech-campus",
    status: "completed",
    description:
      "Gensler designed the Endeavor and Voyager buildings at NVIDIA's Santa Clara headquarters. The two buildings make up the West Campus. Voyager, the second phase, spans 750,000 square feet.",
    scale: "1.25M sq ft across Endeavor and Voyager",
    developer: "NVIDIA",
    timeline: "Endeavor completed in 2017 and Voyager in 2022",
    featured: true,
    sourceNote:
      "NVIDIA's visitor map identifies the West Campus buildings: https://www.nvidia.com/content/dam/en-zz/Solutions/support/corp-facilities-visitor-map-2022.pdf. The development manager gives the sizes and completion years: https://www.srgnc.com/nvidia.",
  },

];

// ── Pulse stats ─────────────────────────────────────────────────────────────

export const DEV_PULSE = [
  {
    value: DEV_PROJECTS.filter((p) => p.status === "under-construction").length.toString(),
    label: "Under Construction",
    note: "Active major projects",
  },
  {
    value: DEV_PROJECTS.filter((p) => p.status === "approved").length.toString(),
    label: "Approved",
    note: "Includes adopted area plans",
  },
  {
    value: DEV_PROJECTS.filter((p) => p.status === "completed").length.toString(),
    label: "Recently Completed",
    note: "Finished in past 5 years",
  },
  {
    value: DEV_PROJECTS.filter((p) => p.featured).length.toString(),
    label: "Signature Projects",
    note: "Generational developments",
  },
];
