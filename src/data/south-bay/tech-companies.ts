// ---------------------------------------------------------------------------
// South Bay Tech Companies — curated 2026 snapshot
// sccEmployeesK: Santa Clara County local jobs estimate (not global headcount)
// Sources: company filings, campus reports, EDD data, news coverage
// ---------------------------------------------------------------------------

export type TechCategory =
  | "chip"
  | "cloud"
  | "software"
  | "network"
  | "ecommerce"
  | "fintech"
  | "security"
  | "social"
  | "hardware"
  | "saas"
  | "robotics"
  | "ai";

export const CATEGORY_LABELS: Record<TechCategory, string> = {
  chip: "Chips",
  cloud: "Cloud",
  software: "Software",
  network: "Networking",
  ecommerce: "E-Commerce",
  fintech: "Fintech",
  security: "Security",
  social: "Social",
  hardware: "Hardware",
  saas: "SaaS",
  robotics: "Robotics",
  ai: "AI",
};

export interface TechCompany {
  id: string;
  name: string;
  chartName: string; // shorter name for chart axis
  ticker?: string;
  city: string;
  category: TechCategory;
  // Dated local employment estimate in thousands. Cite the source and identify
  // its period and geographic coverage. Omit this field without a local estimate.
  sccEmployeesK?: number;
  // Show the geographic scope next to the figure when the source counts a
  // single city or when the scope needs to be distinguished from the HQ city.
  jobsEstimateScope?: string;
  // Cite dated evidence for local jobs, layoff notices, or a company update.
  workforceNote: string;
  highlights: string[];
  description: string;
  color: string; // brand-adjacent color for charts
  careersUrl?: string;
}

export type TechCompanyWithJobsEstimate = TechCompany & { sccEmployeesK: number };

// Local layoff figures refer to positions in California EDD WARN notices.
// Cite the effective dates so readers can distinguish past and scheduled cuts.
// https://edd.ca.gov/en/jobs_and_training/layoff_services_warn/
export const TECH_COMPANIES: TechCompany[] = [
  {
    id: "google",
    name: "Google",
    chartName: "Google",
    ticker: "GOOGL",
    city: "Mountain View",
    category: "cloud",
    // Use the rounded sum of the two city estimates. Mountain View's
    // FY 2024–25 financial report, Schedule 15, p. 193, lists 23,100. Sunnyvale's
    // December 2025 employer list gives 14,498.
    // https://www.mountainview.gov/home/showpublisheddocument/12666/639056544370000000
    // https://www.sunnyvale.ca.gov/business-and-development/economic-development/community-and-business-profiles
    sccEmployeesK: 38,
    workforceNote: "Mountain View estimated 23,100 Google jobs in FY 2024–25. Sunnyvale listed 14,498 in December 2025. WARN notices cover 127 Sunnyvale positions effective November 2025 and March–April 2026.",
    highlights: [
      "Gemini AI driving search, Cloud, and device integration across all products",
      "Waymo robotaxi service expanding commercially to multiple US cities",
    ],
    description:
      "Search, cloud, AI, and advertising. A major campus presence in the South Bay.",
    color: "#4285F4",
    careersUrl: "https://careers.google.com",
  },
  {
    id: "apple",
    name: "Apple",
    chartName: "Apple",
    ticker: "AAPL",
    city: "Cupertino",
    category: "hardware",
    // Caltrain's financing disclosure, Appendix B, p. B-9, gives the
    // 2025 county estimate. The County's 25,000 figure refers to FY 2022–23.
    // https://www.caltrain.com/media/36986/download
    // https://files.santaclaracounty.gov/exjcpb1271/2025-05/fy-25-26-recommended_budget.pdf
    sccEmployeesK: 10.9,
    jobsEstimateScope: "Santa Clara County",
    workforceNote: "Caltrain's financing disclosure estimates 10,936 Apple jobs in Santa Clara County in 2025. WARN notices cover 147 Cupertino and Sunnyvale positions effective Oct. 19, 2026.",
    highlights: [
      "Apple Intelligence on-device AI rolling out across iPhone, Mac, and iPad",
      // https://www.apple.com/newsroom/2026/09/the-new-mac-mini-and-mac-studio-are-available-today/
      "M5 spans iPad Pro, MacBook Air, and MacBook Pro. The Mac mini released in September 2026 uses M6 or M5 Pro.",
    ],
    description:
      "Consumer hardware, software, and services. One Apple Park Way, Cupertino.",
    color: "#555555",
    careersUrl: "https://jobs.apple.com",
  },
  {
    id: "intel",
    name: "Intel",
    chartName: "Intel",
    ticker: "INTC",
    city: "Santa Clara",
    category: "chip",
    // Use the published city figure as a conservative county estimate.
    // Santa Clara's draft FY 2025–26 financial report, Table 18, p. 230:
    // https://santaclara.legistar.com/View.ashx?GUID=0924F60F-11FB-4B12-93D6-75409FC8FC52&ID=16166429&M=F
    sccEmployeesK: 7,
    jobsEstimateScope: "Santa Clara only",
    workforceNote: "Santa Clara's draft FY 2025–26 financial report lists 7,001 Intel employees in the city. WARN notices cover 212 Santa Clara positions from August through November 2026, including 57 effective Nov. 15.",
    highlights: [
      // Intel's filings give the September 2025 stake, the shares still in
      // escrow in September 2026, and the NVIDIA closing date, respectively.
      // https://www.intc.com/filings-reports/all-sec-filings/content/0000050863-25-000179/intc-20250927.htm
      // https://www.intc.com/filings-reports/all-sec-filings/content/0000050863-26-000191/intc-20260926.htm
      // https://www.intc.com/filings-reports/all-sec-filings/xbrl_doc_only/4132
      "Intel reported that the U.S. government held 5.8% of its shares in September 2025 after an $8.9B funding agreement. In September 2026, 132 million shares were still in escrow under the deal. NVIDIA completed a separate $5B investment in December 2025.",
      // Intel's July 21, 2026 announcement describes SP6 design, packaging,
      // and manufacturing collaboration. MediaTek was already a named foundry
      // customer in 2022; do not turn this into a first-ever customer claim.
      // https://www.intc.com/news-events/press-releases/detail/1775/intel-and-fortinet-collaborate-to-advance-cybersecurity
      // https://www.intc.com/news-events/press-releases/detail/1561/intel-and-mediatek-form-foundry-partnership
      "Intel and Fortinet announced a July 2026 collaboration to develop Fortinet's SP6 security processor, combining Intel's chip design, packaging, and manufacturing capabilities",
    ],
    description:
      "CPU pioneer mid-restructuring under CEO Lip-Bu Tan. Once the defining company of Silicon Valley.",
    color: "#0071C5",
    careersUrl: "https://intel.wd1.myworkdayjobs.com/en-US/External",
  },
  {
    id: "cisco",
    name: "Cisco",
    chartName: "Cisco",
    ticker: "CSCO",
    city: "San José",
    category: "network",
    // San José FY 2025 airport financial report, Schedule J. Milpitas
    // FY 2024–25 financial report, Schedule 21, carries forward its prior count.
    // https://www.sanjoseca.gov/home/showpublisheddocument/127017/639003723781700000
    // https://www.milpitas.gov/ArchiveCenter/ViewFile/Item/1490
    // https://edd.ca.gov/siteassets/files/jobs_and_training/warn/warn-report-for-7-1-25-to-6-30-26.pdf
    sccEmployeesK: 11.1,
    workforceNote: "San José listed 7,500 Cisco jobs for FY 2025. Milpitas carried forward 3,600 in its FY 2025 report. WARN notices cover 547 positions in those cities effective October 2025 and July 2026.",
    highlights: [
      "Splunk acquisition ($28B) transforms Cisco into a major security + observability platform",
      "A May 2026 restructuring cuts close to 4,000 roles globally — under 5% of staff — to move spending toward silicon, optics, security, and AI; 236 of the cuts hit the Tasman Drive headquarters",
    ],
    description:
      "Enterprise networking, security, and observability. Its North San José campus is one of the city's biggest private employers.",
    color: "#1BA0D7",
    careersUrl: "https://jobs.cisco.com",
  },
  {
    id: "meta",
    name: "Meta",
    chartName: "Meta",
    ticker: "META",
    city: "Menlo Park",
    category: "social",
    // Base the local estimate on the Meta Platforms line of Sunnyvale's December
    // 2025 employer list. The list also reports a separate Facebook entry.
    // https://www.sunnyvale.ca.gov/business-and-development/economic-development/community-and-business-profiles
    sccEmployeesK: 3,
    jobsEstimateScope: "Sunnyvale only",
    workforceNote: "Sunnyvale listed 3,062 jobs under Meta Platforms in December 2025. WARN notices cover 439 Sunnyvale positions effective March–July 2026.",
    highlights: [
      "Llama open-source AI models advancing Meta AI across Facebook, Instagram, and WhatsApp",
      "Ray-Ban Meta smart glasses remain the consumer bright spot, but the Sunnyvale cuts landed mostly on Reality Labs and the wearables and XR teams behind them",
    ],
    description:
      "Social media, VR/AR, and open-source AI. Menlo Park HQ just over the county line.",
    color: "#0081FB",
    careersUrl: "https://www.metacareers.com",
  },
  {
    id: "nvidia",
    name: "NVIDIA",
    chartName: "NVIDIA",
    ticker: "NVDA",
    city: "Santa Clara",
    category: "chip",
    // Santa Clara draft FY 2025–26 financial report, Table 18, p. 230.
    // https://santaclara.legistar.com/View.ashx?GUID=0924F60F-11FB-4B12-93D6-75409FC8FC52&ID=16166429&M=F
    sccEmployeesK: 2.5,
    jobsEstimateScope: "Santa Clara only",
    workforceNote: "Santa Clara’s draft FY 2025–26 financial report estimates 2,500 NVIDIA jobs in the city.",
    highlights: [
      "Blackwell GPUs now deployed across every major cloud; the next-generation Vera Rubin platform ramps through 2026, with Jensen Huang projecting $1 trillion in Blackwell and Rubin orders by 2027",
      // https://www.sec.gov/Archives/edgar/data/1045810/000104581026000078/nvda-20260902.htm
      // https://blogs.nvidia.com/blog/nvidia-to-acquire-hugging-face/
      "NVIDIA announced a deal on Sept. 3, 2026, to buy Hugging Face for about $11.9B, with up to $1B in employee retention equity. NVIDIA says the platform will remain open to other compute providers.",
    ],
    description:
      "GPUs and AI accelerators. The defining company of the current AI era. Santa Clara's crown jewel.",
    color: "#76B900",
    careersUrl: "https://www.nvidia.com/en-us/about-nvidia/careers/",
  },
  {
    id: "adobe",
    name: "Adobe",
    chartName: "Adobe",
    ticker: "ADBE",
    city: "San José",
    category: "software",
    // San José's FY 2025 airport financial report, Schedule J, lists 2,604
    // Adobe employees in the city, or 2.6K to the nearest hundred.
    // https://www.flysanjose.com/sites/default/files/financial/Airport%20ACFR%20FY25%2011.12.25_0.pdf
    sccEmployeesK: 2.6,
    jobsEstimateScope: "San José only",
    // Adobe's 8-K gives the effective date of the CEO appointment.
    // https://www.sec.gov/Archives/edgar/data/796343/000079634326000144/adbe-20260902.htm
    workforceNote: "San José's FY 2025 figures list 2,604 Adobe employees in the city. Adobe named Anil Chakravarthy CEO effective December 1, 2026.",
    highlights: [
      "Firefly generative AI now integrated throughout Creative Cloud product line",
      // https://www.sec.gov/Archives/edgar/data/796343/000079634324000006/adbe-20231201.htm
      // https://www.sec.gov/Archives/edgar/data/1579878/000162828026009228/fig-20251231.htm
      "Adobe paid a $1B termination fee after its proposed $20B Figma acquisition fell through in 2023. Figma began trading on the NYSE in July 2025.",
    ],
    description:
      "Creative software for design, video, and documents. Firefly AI reshaping how creators work.",
    color: "#FF0000",
    careersUrl: "https://careers.adobe.com",
  },
  {
    id: "paypal",
    name: "PayPal",
    chartName: "PayPal",
    ticker: "PYPL",
    city: "San José",
    category: "fintech",
    // San José FY 2025 airport financial report, Schedule J, lists 2,748.
    // https://www.sanjoseca.gov/home/showpublisheddocument/127017/639003723781700000
    sccEmployeesK: 2.7,
    jobsEstimateScope: "San José only",
    workforceNote: "San José listed 2,748 PayPal employees for FY 2025. A WARN notice covers 251 positions at the San José headquarters effective Oct. 30, 2026.",
    highlights: [
      "Enrique Lores became CEO on March 1, 2026, succeeding Alex Chriss — the board moved after branded checkout, roughly half of PayPal's profit, grew just 1% in the fourth quarter",
      "Reorganized in April 2026 into three operating units, with Venmo carved out as a standalone business for the first time",
    ],
    description:
      "Digital payments and Venmo. The San José fintech resetting under a CEO it recruited away from HP.",
    color: "#003087",
    careersUrl: "https://careers.pypl.com",
  },
  {
    id: "amd",
    name: "AMD",
    chartName: "AMD",
    ticker: "AMD",
    city: "Santa Clara",
    category: "chip",
    // Rounded from city figures of different years: Santa Clara's draft FY 2025–26
    // financial report (Table 18, p. 230) counts 3,000, and San José's capital
    // budget (p. 38) cites its April 2024 estimate of 1,777 for AMD (formerly Xilinx).
    // https://santaclara.legistar.com/View.ashx?GUID=0924F60F-11FB-4B12-93D6-75409FC8FC52&ID=16166429&M=F
    // https://www.sanjoseca.gov/home/showpublisheddocument/120890/638812607480530000
    sccEmployeesK: 5,
    workforceNote: "Santa Clara's draft FY 2025–26 report lists 3,000 AMD employees. San José separately estimated about 1,800 in 2024. MI350 GPUs and multi-year OpenAI and Meta deals drive data center growth.",
    highlights: [
      "MI355X AI GPU competes head-to-head with NVIDIA's Blackwell B200; the MI400 series ramps in 2026",
      "EPYC server CPUs dominant across major cloud providers — AWS, Azure, Google Cloud",
    ],
    description:
      "CPUs and GPUs for PCs, servers, and AI. The other chip giant headquartered in Santa Clara.",
    color: "#ED1C24",
    careersUrl: "https://careers.amd.com",
  },
  {
    id: "servicenow",
    name: "ServiceNow",
    chartName: "ServiceNow",
    ticker: "NOW",
    city: "Santa Clara",
    category: "saas",
    // EDD WARN reports: 54 on Aug. 17, 154 on Sep. 28, 2 on Dec. 14, and 37 on Jan. 4.
    // https://edd.ca.gov/en/jobs_and_training/layoff_services_warn/
    workforceNote: "WARN notices cover 208 Lawson Lane positions in August and September 2026 and 39 scheduled for December 2026 and January 2027.",
    highlights: [
      "Now Platform AI Agents automating enterprise IT, HR, and customer workflows at scale",
      "AI agents expanding across IT, HR, customer service, and other Now Platform workflows",
    ],
    description:
      "Enterprise workflow automation. The quiet giant of South Bay SaaS.",
    color: "#62D84E",
    careersUrl: "https://careers.servicenow.com",
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    chartName: "LinkedIn",
    city: "Sunnyvale",
    category: "social",
    // Mountain View's FY 2024–25 financial report, Schedule 15, p. 193, lists
    // 2,500 employees. Sunnyvale's December 2025 employer list gives 716.
    // https://www.mountainview.gov/home/showpublisheddocument/12666/639056544370000000
    // https://www.sunnyvale.ca.gov/business-and-development/economic-development/community-and-business-profiles
    sccEmployeesK: 3,
    workforceNote: "Mountain View estimated 2,500 LinkedIn jobs in FY 2024–25. Sunnyvale listed 716 in December 2025. WARN notices cover 477 local positions effective July 13, 2026.",
    highlights: [
      "May 2026 WARN notices cover 606 California positions effective July 13, including 411 at the Mountain View and Sunnyvale offices and 66 Mountain View home-office roles.",
      "B2B advertising and Premium subscriptions driving revenue growth for Microsoft",
    ],
    description:
      "Professional network and recruiting platform. Microsoft-owned, headquartered in Sunnyvale.",
    color: "#0A66C2",
    careersUrl: "https://careers.linkedin.com",
  },
  {
    id: "juniper",
    name: "Juniper Networks",
    chartName: "Juniper",
    city: "Sunnyvale",
    category: "network",
    // Sunnyvale’s December 2025 employer list gives 587 under Juniper Networks.
    // https://www.sunnyvale.ca.gov/business-and-development/economic-development/community-and-business-profiles
    sccEmployeesK: 0.6,
    jobsEstimateScope: "Sunnyvale only",
    workforceNote: "Sunnyvale listed 587 jobs under Juniper Networks in December 2025, after Hewlett Packard Enterprise acquired the company in July.",
    highlights: [
      "HPE acquisition closed July 2025 after a DOJ antitrust settlement — Juniper now part of the HPE networking portfolio",
      "Mist AI-driven networking platform being integrated into HPE product suite",
    ],
    description:
      "Enterprise networking. Now part of Hewlett Packard Enterprise after a $14B acquisition that closed in July 2025.",
    color: "#84BD00",
    careersUrl: "https://careers.hpe.com",
  },
  {
    id: "western-digital",
    name: "Western Digital",
    chartName: "W. Digital",
    ticker: "WDC",
    city: "San José",
    category: "hardware",
    // San José FY 2025 airport financial report, Schedule J, lists 2,221.
    // https://www.sanjoseca.gov/home/showpublisheddocument/127017/639003723781700000
    // https://edd.ca.gov/siteassets/files/jobs_and_training/warn/warn-report-for-7-1-25-to-6-30-26.pdf
    sccEmployeesK: 2.2,
    jobsEstimateScope: "San José only",
    workforceNote: "San José listed 2,221 Western Digital employees for FY 2025. WARN notices cover 134 Great Oaks Parkway positions effective January 2026.",
    highlights: [
      "SanDisk spin-off completed February 2025 — WD now a focused hard drive company",
      "Hard drive demand rising again with AI data center storage needs driving enterprise sales",
    ],
    description:
      "Data storage hardware. Split off SanDisk to focus on the hard drive business.",
    color: "#CC1414",
    careersUrl: "https://www.westerndigital.com/careers",
  },
  {
    id: "ebay",
    name: "eBay",
    chartName: "eBay",
    ticker: "EBAY",
    city: "San José",
    category: "ecommerce",
    // San José FY 2025 airport financial report, Schedule J, lists 2,364.
    // https://www.sanjoseca.gov/home/showpublisheddocument/127017/639003723781700000
    sccEmployeesK: 2.4,
    jobsEstimateScope: "San José only",
    workforceNote: "San José listed 2,364 eBay employees for FY 2025. WARN notices cover 243 San José headquarters positions in February 2026 and 229 more in October.",
    highlights: [
      "Cut 800 jobs — 6% of the company — in February 2026, a week after agreeing to buy resale app Depop for $1.2B; 243 of those were at the San José headquarters",
      "Authenticity Guarantee expanding to more collectible and luxury product categories",
    ],
    description:
      "Online marketplace pioneer. Refocused on enthusiast categories — sneakers, collectibles, luxury.",
    color: "#E53238",
    careersUrl: "https://jobs.ebayinc.com",
  },
  {
    id: "palo-alto",
    name: "Palo Alto Networks",
    chartName: "Palo Alto",
    ticker: "PANW",
    city: "Santa Clara",
    category: "security",
    // FY 2026 Form 10-K, Item 2: https://investors.paloaltonetworks.com/static-files/f2f15200-725b-44cc-9988-4fdacf624c98
    workforceNote: "Palo Alto Networks extended its Santa Clara headquarters leases through July 2040.",
    highlights: [
      "'Platformization' strategy winning large enterprise security consolidation deals from point-product vendors",
      "Precision AI features now embedded across the full security product portfolio",
    ],
    description:
      "Cybersecurity platform spanning network, cloud, and security operations.",
    color: "#FA582D",
    careersUrl: "https://jobs.paloaltonetworks.com",
  },
  {
    id: "zoom",
    name: "Zoom",
    chartName: "Zoom",
    ticker: "ZM",
    city: "San José",
    category: "saas",
    // FY 2026 Form 10-K: https://investors.zoom.us/static-files/7370d7ce-5293-4f6f-b91e-6eb90c9a37b3
    workforceNote: "Zoom reported 4.4% year-over-year revenue growth in fiscal 2026.",
    highlights: [
      "Zoom Workplace platform adds AI Companion for meeting summaries and conversation intelligence",
      // Zoom's July 2026 Form 10-Q gives the closing date and cash price.
      // https://investors.zoom.us/static-files/9d9a1071-5cfd-4371-bf6f-506eed0f5cea
      "Zoom acquired Common Room for $266.8 million on July 17, 2026, adding buyer intelligence and AI tools for sales teams to Zoom Revenue Accelerator.",
    ],
    description:
      "Video meetings and workplace collaboration. A COVID-era breakout finding its steady state.",
    color: "#2D8CFF",
    careersUrl: "https://careers.zoom.us",
  },
  {
    id: "applied-materials",
    name: "Applied Materials",
    chartName: "AMAT",
    ticker: "AMAT",
    city: "Santa Clara",
    category: "chip",
    // Santa Clara's draft FY 2025–26 financial report, Table 18, p. 230, lists
    // 8,500 employees. Sunnyvale's December 2025 employer list gives 2,919.
    // https://santaclara.legistar.com/View.ashx?GUID=0924F60F-11FB-4B12-93D6-75409FC8FC52&ID=16166429&M=F
    // https://www.sunnyvale.ca.gov/business-and-development/economic-development/community-and-business-profiles
    sccEmployeesK: 11,
    workforceNote: "Santa Clara's draft FY 2025–26 report lists 8,500 Applied Materials employees. Sunnyvale listed 2,919 in December 2025. October 2025 WARN filings cover 363 county positions effective Dec. 23, 2025.",
    highlights: [
      "Deposition, etch, and inspection equipment used to produce advanced logic and HBM memory",
      "Equipment backlog driven by TSMC, Samsung, and Intel expanding AI chip capacity",
    ],
    description:
      "Semiconductor manufacturing equipment used across advanced logic and memory production.",
    color: "#1b6ca8",
    careersUrl: "https://careers.appliedmaterials.com",
  },
  {
    id: "supermicro",
    name: "Super Micro Computer",
    chartName: "Supermicro",
    ticker: "SMCI",
    city: "San José",
    category: "hardware",
    // Caltrain's financing disclosure, Appendix B, p. B-9: 2025 county estimate.
    // https://www.caltrain.com/media/36986/download
    sccEmployeesK: 3.1,
    workforceNote: "Caltrain's financing disclosure estimates 3,073 Supermicro jobs in Santa Clara County in 2025.",
    highlights: [
      "Supplier of NVIDIA GPU server systems used for AI training and inference",
      "Revenue surged with AI infrastructure boom; resolved SEC filing delays and auditor issues in 2024-25",
    ],
    description:
      "AI servers and GPU systems for training, inference, and data-center workloads.",
    color: "#e07b39",
    careersUrl: "https://jobs.supermicro.com/",
  },
];

export const RANKED_TECH_EMPLOYERS = TECH_COMPANIES
  .filter((company): company is TechCompanyWithJobsEstimate => company.sccEmployeesK !== undefined)
  .sort((a, b) => b.sccEmployeesK - a.sccEmployeesK);

// Top employers sorted for chart (top 10 by SCC employment)
export const CHART_DATA = RANKED_TECH_EMPLOYERS
  .slice(0, 10)
  .map((c) => ({
    name: c.chartName,
    headcount: c.sccEmployeesK,
    color: c.color,
  }));

// ---------------------------------------------------------------------------
// More SCC tech companies — mid-size established + notable startups
// ---------------------------------------------------------------------------

export interface SccTechSpotlight {
  id: string;
  name: string;
  city: string;
  category: TechCategory | "medtech" | "eda";
  stage: "public" | "startup" | "growth";
  tagline: string;
  color: string;
  url: string;
  // Companywide unless explicitly labeled SCC/local. Date filing-backed counts;
  // mark estimates with "~" and omit a headcount when it has no reliable source.
  // Preserve full-time vs. total scope and cite the filing beside the entry.
  // A global filing count never establishes or replaces an SCC-local estimate.
  employeesNote: string;
}

export const SCC_SPOTLIGHT: SccTechSpotlight[] = [
  {
    id: "intuit",
    name: "Intuit",
    city: "Mountain View",
    category: "software",
    stage: "public",
    tagline: "TurboTax, QuickBooks, and Credit Karma. Major Mountain View campus.",
    color: "#236cff",
    url: "https://www.intuit.com",
    // FY 2026 Form 10-K, Human Capital.
    // https://www.sec.gov/Archives/edgar/data/896878/000089687826000037/intu-20260731.htm
    employeesNote: "~18,600 employees globally (Jul 2026)",
  },
  {
    id: "broadcom",
    name: "Broadcom",
    city: "Palo Alto",
    category: "chip",
    stage: "public",
    tagline: "Semiconductors and enterprise software (VMware), headquartered in Palo Alto.",
    color: "#CC0000",
    url: "https://www.broadcom.com",
    // FY 2025 10-K: https://www.sec.gov/Archives/edgar/data/1730168/000173016825000121/avgo-20251102.htm
    employeesNote: "~33,000 employees globally (Nov 2025)",
  },
  {
    id: "arista",
    name: "Arista Networks",
    city: "Santa Clara",
    category: "network",
    stage: "public",
    tagline: "Cloud networking switches powering hyperscale data centers. Fast-growing alternative to Cisco.",
    color: "#FF6600",
    url: "https://www.arista.com",
    employeesNote: "5K employees globally",
  },
  {
    id: "fortinet",
    name: "Fortinet",
    city: "Sunnyvale",
    category: "security",
    stage: "public",
    tagline: "Network security appliances and SASE platform. Built and run by Ken Xie out of Sunnyvale.",
    color: "#EE3124",
    url: "https://www.fortinet.com",
    // FY 2025 10-K: https://www.sec.gov/Archives/edgar/data/1262039/000126203926000007/ftnt-20251231.htm
    employeesNote: "15,109 employees globally (Dec 2025)",
  },
  {
    id: "cadence",
    name: "Cadence Design",
    city: "San José",
    category: "eda",
    stage: "public",
    tagline: "Electronic design automation software used to develop advanced semiconductors.",
    color: "#00A896",
    url: "https://www.cadence.com",
    // FY 2025 10-K: https://www.sec.gov/Archives/edgar/data/813672/000081367226000016/cdns-20251231.htm
    employeesNote: "~13,800 employees globally (Dec 2025)",
  },
  {
    id: "synopsys",
    name: "Synopsys",
    city: "Sunnyvale",
    category: "eda",
    stage: "public",
    tagline: "The other EDA giant. Closed its $35B acquisition of Ansys in July 2025 to add simulation to chip design software.",
    color: "#5C3693",
    url: "https://www.synopsys.com",
    // FY 2025 10-K, including Ansys: https://www.sec.gov/Archives/edgar/data/883241/000088324125000028/snps-20251031.htm
    employeesNote: "~28,000 employees globally (Oct 2025)",
  },
  {
    // Renamed 2026-08-07: Pure Storage rebranded to Everpure on 2026-02-23 and
    // began trading under the new name on the NYSE 2026-03-05 (ticker stays PSTG).
    // The purestorage.com domain now redirects to everpuredata.com. The `id` and
    // logo-manifest key stay "pure-storage" so the existing logo keeps resolving.
    id: "pure-storage",
    name: "Everpure",
    city: "Santa Clara",
    category: "hardware",
    stage: "public",
    tagline: "All-flash storage arrays for enterprise and AI data infrastructure, sold as Pure Storage until a February 2026 rebrand that pushed the company past storage hardware into managing the data itself.",
    color: "#FF6900",
    url: "https://www.everpuredata.com",
    // FY 2026 10-K: https://www.sec.gov/Archives/edgar/data/1474432/000147443226000027/pstg-20260201.htm
    employeesNote: "~6,400 employees globally (Feb 2026)",
  },
  {
    id: "nutanix",
    name: "Nutanix",
    city: "San José",
    category: "cloud",
    stage: "public",
    tagline: "Hybrid cloud infrastructure software. Hyperconverged infrastructure pioneer finding its post-VMware moment.",
    color: "#024DA1",
    url: "https://www.nutanix.com",
    // FY 2026 Form 10-K, Employees and Human Capital.
    // https://www.sec.gov/Archives/edgar/data/1618732/000119312526394793/ntnx-20260731.htm
    employeesNote: "~8,350 employees globally (Jul 2026)",
  },
  {
    id: "intuitive-surgical",
    name: "Intuitive Surgical",
    city: "Sunnyvale",
    category: "medtech",
    stage: "public",
    tagline: "da Vinci robotic surgery systems from a pioneer in robot-assisted surgery.",
    color: "#00A3E0",
    url: "https://www.intuitive.com",
    // FY 2025 10-K: https://www.sec.gov/Archives/edgar/data/1035267/000103526726000010/isrg-20251231.htm
    employeesNote: "~17,021 full-time employees globally (Dec 2025)",
  },
  {
    id: "cerebras",
    name: "Cerebras Systems",
    city: "Sunnyvale",
    category: "chip",
    stage: "public",
    tagline: "Wafer-scale AI processors built on a single chip roughly the size of a dinner plate. Went public on the Nasdaq (CBRS) May 14, 2026, raising about $5.5B and surging roughly 68% on debut.",
    color: "#FF4D00",
    url: "https://cerebras.ai",
    // IPO S-1: https://www.sec.gov/Archives/edgar/data/2021728/000162828026025762/cerebras-sx1april2026.htm
    employeesNote: "708 full-time employees globally (Dec 2025)",
  },
  // Groq moved to San José and is no longer a chip company — both facts were
  // stale here for months. HQ: the company's SEC Form D filed 2026-07-24 lists
  // 2700 Zanker Road, Suite 150, San José 95134 as Groq LLC's business and
  // mailing address, and EDGAR carries the same address on the entity record.
  // That beats the older 400 Castro St, Mountain View address the directories
  // and Wikipedia still repeat. Groq's own 2026 press releases dateline "San
  // Francisco, CA" — that is where the announcements are issued, not an HQ
  // claim, and the boilerplate on both names no city at all, so the filing wins.
  // Business: the December 2025 NVIDIA licensing agreement took the LPU chip
  // line and the founding leadership; what is left is an inference cloud.
  {
    id: "groq",
    name: "Groq",
    city: "San José",
    category: "cloud",
    stage: "growth",
    tagline: "Built the LPU inference chip, then licensed the technology to NVIDIA in a non-exclusive December 2025 deal reported at roughly $20B — one that took founder Jonathan Ross, president Sunny Madra, and much of the staff to NVIDIA with it. Groq stayed independent and rebuilt around the cloud instead of the silicon, running inference for more than six million developers under CEO Adam Winter.",
    color: "#00D4AA",
    url: "https://groq.com",
    employeesNote: "13 data centers across North America, Europe, the Middle East, and Asia-Pacific",
  },
  {
    id: "tenstorrent",
    name: "Tenstorrent",
    // The October 2026 financing announcement lists Santa Clara among its offices.
    // https://tenstorrent.com/newsroom/tenstorrent-announces-series-e
    city: "Santa Clara",
    category: "chip",
    stage: "growth",
    tagline: "RISC-V AI chips led by chip legend Jim Keller. Open-architecture play against NVIDIA.",
    color: "#6B21A8",
    url: "https://tenstorrent.com",
    employeesNote: "",
  },
  {
    id: "d-matrix",
    name: "d-Matrix",
    city: "Santa Clara",
    category: "chip",
    stage: "startup",
    tagline: "Its Corsair in-memory compute chip targets AI inference at the data center edge. Microsoft-backed; raised a $275M Series C in late 2025 at a $2B valuation (~$450M total) to take on NVIDIA on inference.",
    color: "#1E3A5F",
    url: "https://www.d-matrix.ai",
    // https://www.d-matrix.ai/announcements/d-matrix-raises-275-million-to-power-the-age-of-ai-inference/
    employeesNote: "250+ employees globally (Nov 2025)",
  },
  {
    id: "odyssey",
    name: "Odyssey",
    city: "Palo Alto",
    category: "ai",
    stage: "startup",
    tagline: "AI lab building general world models: causal, multimodal systems that simulate physical environments for robotics, science, gaming, healthcare, and defense. Raised a $310M Series B at a $1.45B valuation in June 2026, with Amazon, AMD Ventures, GV, EQT, and IQT joining Natural Capital.",
    color: "#2563eb",
    url: "https://odyssey.systems",
    employeesNote: "Founded by self-driving car veterans",
  },
  // Ampere became a wholly owned SoftBank subsidiary on November 25, 2025.
  // https://amperecomputing.com/press/completion-of-acquisition-of-ampere-computing
  // Note: Rivos (Mountain View, RISC-V SoCs) was dropped from the spotlight.
  // Meta acquired it in late 2025 and the team now builds Meta's in-house AI
  // silicon, so it is neither a startup nor an independent growth company —
  // the two things this section promises. The old entry also carried a "~$2B"
  // price tag that no party ever confirmed; terms were never disclosed.
  {
    id: "tylsemi",
    name: "TYLsemi",
    city: "San José",
    category: "chip",
    stage: "startup",
    tagline: "Sells the building blocks of a custom AI chip: ready-made chiplets for connectivity, power, and memory, plus a platform that takes a design from architecture through manufacturing. Came out of stealth in July 2026 with $43M.",
    color: "#7c3aed",
    url: "https://www.tylsemi.ai",
    employeesNote: "Led by former Alphawave and SiFive silicon executives",
  },
  {
    id: "sambanova",
    name: "SambaNova Systems",
    city: "Palo Alto",
    category: "chip",
    stage: "growth",
    tagline: "Full-stack AI inference built on its Reconfigurable Dataflow Unit (RDU) chip, paired with a software layer tuned for large models. Co-founded by Stanford CS professors.",
    color: "#E85D04",
    url: "https://sambanova.ai",
    employeesNote: "~300 employees",
  },
  {
    id: "nile",
    name: "Nile",
    city: "San José",
    category: "network",
    stage: "growth",
    tagline: "Campus networking delivered as a subscription service — the WiFi and wired infrastructure for your building, managed end-to-end. Founded by ex-Cisco and Juniper veterans.",
    color: "#0EA5E9",
    url: "https://www.nilesecure.com",
    employeesNote: "~200 employees",
  },
  // Figure's BMW line was stale ("BMW pilot underway"). The Figure 02 fleet
  // finished an 11-month run at BMW Spartanburg and was retired in late 2025
  // (BGR, Dec 4 2025; Interesting Engineering). No 2026 Figure 03 deployment
  // at the plant could be confirmed, so the card says only what's documented.
  // https://www.bgr.com/2039425/humanoid-ai-robot-retired-figure-02-bmw-x3/
  {
    id: "figure-ai",
    name: "Figure AI",
    city: "San José",
    category: "robotics",
    stage: "startup",
    tagline: "Humanoid robots for real warehouse and factory work, now mass-produced at its BotQ factory in San José. Raised $1B+ in a 2025 Series C at a $39B valuation, with backing from NVIDIA, Intel Capital, Qualcomm, and Salesforce. Its earlier Figure 02 robots finished an 11-month run at BMW's Spartanburg plant in late 2025, helping build more than 30,000 X3s.",
    color: "#18181B",
    url: "https://figure.ai",
    employeesNote: "",
  },
  // 1X Technologies now lists San Carlos, in San Mateo County, as its base.
  // https://www.1x.tech/about
  {
    id: "glean",
    name: "Glean",
    city: "Palo Alto",
    category: "saas",
    stage: "growth",
    tagline: "Enterprise AI search across every app your company uses — Slack, Drive, GitHub, Salesforce, and more. Series F at $7.2B valuation; crossed $300M ARR in May 2026.",
    color: "#7C3AED",
    url: "https://www.glean.com",
    employeesNote: "~1,000 employees",
  },
  {
    id: "rubrik",
    name: "Rubrik",
    city: "Palo Alto",
    category: "security",
    stage: "public",
    tagline: "Data security cloud — backup, ransomware recovery, and data observability. IPO'd April 2024. Growing fast as ransomware threats escalate.",
    color: "#00B4D8",
    url: "https://www.rubrik.com",
    // FY 2026 Form 10-K, Human Capital.
    // https://www.sec.gov/Archives/edgar/data/1943896/000194389626000013/rbrk-20260131.htm
    employeesNote: "~3,797 full-time employees worldwide (Jan 2026)",
  },
  {
    id: "automation-anywhere",
    name: "Automation Anywhere",
    city: "San José",
    category: "saas",
    stage: "growth",
    tagline: "Agentic AI automation platform for enterprise workflows. One of the original RPA companies, now reinventing itself for the AI-agent era.",
    color: "#FF6B00",
    // The main site's TLS certificate expired Nov. 23, 2026. Link to the company's documentation.
    url: "https://docs.automationanywhere.com/",
    employeesNote: "~3,000 employees globally",
  },
  {
    id: "cohesity",
    name: "Cohesity",
    city: "San José",
    category: "cloud",
    stage: "growth",
    // https://www.cohesity.com/blogs/open-letter-to-customers/
    tagline: "Data management and backup platform with AI search across your stored data. Cohesity combined with Veritas’ enterprise data protection business in December 2024.",
    color: "#00875A",
    url: "https://www.cohesity.com",
    employeesNote: "5,000+ employees worldwide at the Dec 2024 merger",
  },
  {
    id: "eridu",
    name: "Eridu",
    city: "Saratoga",
    category: "network",
    stage: "startup",
    // https://eridu.ai/pr/eridu-emerges-from-stealth-with-over-200m-in-funding/
    tagline: "Develops AI data center networking designed to use fewer switch tiers. Eridu emerged from stealth in March 2026 with more than $200M in total funding, including a new Series A.",
    color: "#0EA5E9",
    url: "https://eridu.ai",
    employeesNote: "",
  },
  {
    id: "sunday-robotics",
    name: "Sunday",
    city: "Mountain View",
    category: "robotics",
    stage: "startup",
    tagline: "Building Memo, a household robot that does dishes, laundry, and tidying. Raised $165M in a March 2026 Series B at a $1.15B valuation and plans a late-2026 beta.",
    color: "#F59E0B",
    url: "https://www.sunday.ai",
    // Sunday's March announcement counts engineers and researchers.
    // https://www.globenewswire.com/news-release/2026/03/12/3254877/0/en/sunday-raises-165m-to-launch-first-autonomous-robots-by-thanksgiving.html
    employeesNote: "70+ engineers and researchers (Mar 2026)",
  },
  {
    id: "lyte",
    name: "Lyte",
    city: "Sunnyvale",
    category: "robotics",
    stage: "startup",
    tagline: "Builds the perception stack robots use to see and move safely — custom silicon, multimodal sensors, and spatial software. Entered production in 2026 and raised a $165M Series C at a $1.6B valuation.",
    color: "#8B5CF6",
    url: "https://lyte.ai",
    employeesNote: "Hiring across silicon, software, optics, manufacturing + operations",
  },
  {
    id: "axiado",
    name: "Axiado",
    city: "San José",
    category: "security",
    stage: "growth",
    tagline: "Chips that embed security and AI monitoring directly into data center control hardware. Protects agentic AI infrastructure at the silicon level. $100M Series C+ in Dec 2025; growing 38% year over year.",
    color: "#DC2626",
    url: "https://axiado.com",
    employeesNote: "~128 employees",
  },
  {
    id: "marvell",
    name: "Marvell Technology",
    city: "Santa Clara",
    category: "chip",
    stage: "public",
    tagline: "Custom AI ASICs for Amazon and Google, plus the networking silicon inside most hyperscale data centers. One of the quieter AI infrastructure plays — their chips are everywhere, but their name rarely comes up.",
    color: "#1D4ED8",
    url: "https://www.marvell.com",
    // FY 2026 Form 10-K, Human Capital (January 31, 2026): 7,480 worldwide.
    // https://www.sec.gov/Archives/edgar/data/1835632/000183563226000011/mrvl-20260131.htm
    employeesNote: "7,480 employees globally (Jan 2026)",
  },
  {
    id: "kla",
    name: "KLA Corporation",
    city: "Milpitas",
    category: "chip",
    stage: "public",
    tagline: "Semiconductor yield management — the tools that catch defects on wafers before they become bad chips.",
    color: "#0F766E",
    url: "https://www.kla.com",
    // FY 2026 Form 10-K, Human Capital.
    // https://www.sec.gov/Archives/edgar/data/319201/000031920126000027/klac-20260630.htm
    employeesNote: "~17,000 regular full-time employees globally (Jun 2026)",
  },
  {
    id: "lightmatter",
    name: "Lightmatter",
    city: "Mountain View",
    category: "chip",
    stage: "growth",
    tagline: "Photonic interconnect chips that move data between AI accelerators using light instead of copper — solving the bandwidth bottleneck that limits today's GPU clusters. $400M Series D in 2024. Founded by MIT researchers.",
    color: "#7C3AED",
    url: "https://lightmatter.com",
    employeesNote: "~300 employees",
  },
  {
    // The company dropped "Labs" and later moved from lambda.ai to lambda.com:
    // https://lambda.com/blog/lambda-ai-is-now-lambda-com (Nov 5, 2026).
    // Keep "lambda-labs" as the id and logo-manifest key so the logo resolves.
    id: "lambda-labs",
    name: "Lambda",
    city: "San José",
    category: "cloud",
    stage: "growth",
    tagline: "GPU cloud built for AI teams — H100 and A100 clusters you can rent by the hour without a hyperscaler contract. The go-to option for startups and researchers who can't get AWS quota. More than $3B raised, including a $1.5B Series E in late 2025; weighing a 2026 IPO.",
    color: "#EA580C",
    url: "https://lambda.com",
    employeesNote: "~250 employees",
  },
  {
    id: "applied-intuition",
    name: "Applied Intuition",
    city: "Mountain View",
    category: "software",
    stage: "growth",
    tagline: "Simulation and testing software for autonomous vehicles. Used by Ford, GM, Mercedes, Toyota, and most major AV/ADAS programs to validate self-driving systems before they hit the road. Valued at $15B after a $600M Series F in June 2025.",
    color: "#0052cc",
    url: "https://appliedintuition.com",
    employeesNote: "~1,200 employees",
  },
  {
    id: "netapp",
    name: "NetApp",
    city: "San José",
    category: "cloud",
    stage: "public",
    tagline: "Cloud data management and storage for enterprise and AI workloads. Decades of storage expertise reinvented for hybrid and multi-cloud environments. Major platform for organizations managing petabytes of AI training data.",
    color: "#00b8d9",
    url: "https://www.netapp.com",
    employeesNote: "~12K employees globally",
  },
  {
    id: "sandisk",
    name: "SanDisk",
    city: "Milpitas",
    category: "hardware",
    stage: "public",
    tagline: "Flash storage company making consumer SSDs, memory cards, and enterprise NAND solutions. Spun off from Western Digital in February 2025 and trades independently as SNDK; founded in 1988 and headquartered in Milpitas.",
    color: "#E31937",
    url: "https://www.sandisk.com/company/newsroom",
    // FY 2026 10-K: https://www.sec.gov/Archives/edgar/data/2023554/000162828026057406/sndk-20260703.htm
    employeesNote: "~11,100 employees globally (Jul 2026)",
  },
  {
    id: "trellix",
    name: "Trellix",
    city: "Milpitas",
    category: "security",
    stage: "growth",
    tagline: "Enterprise cybersecurity platform (XDR) formed in 2022 from the merger of McAfee Enterprise and FireEye. Protects governments and large enterprises from advanced persistent threats.",
    color: "#C41E3A",
    url: "https://www.trellix.com",
    employeesNote: "~4K employees",
  },
  {
    id: "lumentum",
    name: "Lumentum",
    city: "San José",
    category: "hardware",
    stage: "public",
    tagline: "Lumentum makes VCSEL lasers for 3D sensing and optical transceivers that connect cloud data centers. Spun out of JDSU in 2015, headquartered in San José.",
    color: "#0077C8",
    url: "https://www.lumentum.com",
    // FY 2026 10-K also confirms HQ at 1001 Ridder Park Drive, San José:
    // https://www.sec.gov/Archives/edgar/data/1633978/000162828026057358/lite-20260627.htm
    employeesNote: "~13,757 full-time employees globally (Jun 2026)",
  },
  {
    id: "chargepoint",
    name: "ChargePoint",
    city: "Campbell",
    category: "hardware",
    stage: "public",
    tagline: "EV charging hardware, software, and network services from a company headquartered in Campbell, with stations across the South Bay.",
    color: "#0C4B1E",
    url: "https://www.chargepoint.com",
    // FY 2026 Form 10-K and the July 2026 Form 10-Q's reorganization note.
    // https://www.sec.gov/Archives/edgar/data/1777393/000177739326000013/chpt-20260131.htm
    // https://www.sec.gov/Archives/edgar/data/1777393/000162828026060770/chpt-20260731.htm
    employeesNote: "~1,440 employees worldwide in Jan 2026, before a reduction of about 146 positions in March.",
  },
  {
    id: "zscaler",
    name: "Zscaler",
    // The November 23, 2026 8-K lists the Santa Clara headquarters and
    // confirms the pending CrowdStrike deal.
    // https://ir.zscaler.com/static-files/bc663ba9-3b15-4da7-9fcc-6c3975abf2fd
    city: "Santa Clara",
    category: "security",
    stage: "public",
    tagline: "Cloud security platform for access to apps and data, headquartered in Santa Clara. In November 2026, Zscaler announced it had agreed to be acquired by CrowdStrike.",
    color: "#0061FF",
    url: "https://www.zscaler.com",
    // FY 2026 10-K: https://www.sec.gov/Archives/edgar/data/1713683/000171368326000157/zs-20260731.htm
    employeesNote: "8,700+ employees globally (Jul 2026)",
  },
  {
    id: "barracuda-networks",
    name: "Barracuda Networks",
    city: "Campbell",
    category: "security",
    stage: "growth",
    tagline: "Email security and cloud backup protecting 200,000+ businesses from spam, ransomware, and data loss. Founded in 2003 by Dean Drako, Michael Perone, and Zach Levow; privately held after KKR bought it from Thoma Bravo in 2022.",
    color: "#E01E24",
    url: "https://www.barracuda.com",
    employeesNote: "~2K employees",
  },
  {
    id: "western-digital",
    name: "Western Digital",
    city: "San José",
    category: "hardware",
    stage: "public",
    // The founding date is not the start of its San José presence: the company
    // was founded in Santa Ana, per its FY 2021 Form 10-K, Business overview.
    // https://www.sec.gov/Archives/edgar/data/106040/000010604021000040/wdc-20210702.htm
    tagline: "After spinning off SanDisk in February 2025, Western Digital focuses on hard drives and enterprise cloud storage for data centers. Founded in Santa Ana in 1970, it is now headquartered in San José.",
    color: "#003DA5",
    url: "https://www.westerndigital.com",
    // FY 2026 10-K: https://investor.wdc.com/static-files/12a72667-a479-42d3-abfa-5046fa1050a0
    employeesNote: "~40,000 employees globally (FY 2026)",
  },
  {
    id: "matx",
    name: "MatX",
    city: "Mountain View",
    category: "chip",
    stage: "startup",
    tagline: "AI chip startup building LLM training processors claimed to be 10× more efficient than Nvidia GPUs. Founded by ex-Google hardware engineers; $500M Series B in Feb 2026.",
    color: "#7C3AED",
    url: "https://matx.com",
    employeesNote: "~50 employees (early stage)",
  },
  {
    id: "ayar-labs",
    name: "Ayar Labs",
    city: "San José",
    category: "chip",
    stage: "growth",
    tagline: "Co-packaged optics pioneer replacing copper interconnects with light in AI data centers — reducing latency and power consumption. $500M Series E in March 2026; backed by AMD, NVIDIA, MediaTek.",
    color: "#06B6D4",
    url: "https://ayarlabs.com",
    employeesNote: "~200 employees",
  },
  {
    id: "kai-security",
    name: "Kai",
    city: "San José",
    category: "security",
    stage: "startup",
    tagline: "Agentic AI cybersecurity platform bridging IT and OT security — autonomous threat detection and response at machine speed. $125M in March 2026.",
    color: "#EA580C",
    url: "https://www.kai.security/",
    employeesNote: "",
  },
  {
    id: "rhoda-ai",
    name: "Rhoda AI",
    city: "Palo Alto",
    category: "robotics",
    stage: "startup",
    tagline: "Industrial robotics foundation model trained on internet-scale video, enabling factory and logistics robots to adapt in real-world conditions. $450M Series A, $1.7B valuation.",
    color: "#059669",
    url: "https://rhoda.ai",
    employeesNote: "",
  },
  {
    id: "netflix",
    name: "Netflix",
    city: "Los Gatos",
    category: "software",
    stage: "public",
    tagline: "Subscription streaming service headquartered in Los Gatos. Founded in 1997, Netflix helped make on-demand streaming mainstream.",
    color: "#E50914",
    url: "https://www.netflix.com",
    // FY 2025 10-K: https://www.sec.gov/Archives/edgar/data/1065280/000106528026000034/nflx-20251231.htm
    employeesNote: "~16,000 full-time employees globally (Dec 2025)",
  },
  {
    id: "arm-holdings",
    name: "Arm Holdings",
    city: "San José",
    category: "chip",
    stage: "public",
    // Arm's data-center material describes CPUs orchestrating accelerators;
    // it does not establish that most AI accelerators use Arm architecture.
    // https://www.arm.com/markets/cloud-ai/datacenter-ai
    tagline: "Designs the processor architectures inside virtually every smartphone on Earth — including Apple Silicon and Qualcomm Snapdragon. Cambridge-headquartered, with a major North American campus in San José. Re-listed on NASDAQ in 2023.",
    color: "#0091BD",
    url: "https://www.arm.com",
    // FY 2026 20-F: https://www.sec.gov/Archives/edgar/data/1973239/000197323926000097/arm-20260331.htm
    employeesNote: "9,584 employees globally (Mar 2026)",
  },
  {
    id: "quantumscape",
    name: "QuantumScape",
    city: "San José",
    category: "hardware",
    stage: "public",
    // Eliminating one anode-interface loss mechanism is not zero battery fade.
    // https://www.quantumscape.com/battery-technology/ reports >95% retention
    // after 1,000+ cycles for its A0 prototype, not degradation-free cells.
    tagline: "Developing solid-state lithium-metal battery cells for next-gen EVs, designed for higher energy density and faster charging. Volkswagen is a lead strategic partner.",
    color: "#0066CC",
    url: "https://www.quantumscape.com",
    employeesNote: "~700 employees",
  },
  // Celestial AI was removed 2026-08-07: Marvell completed its $3.25B acquisition
  // on 2026-02-02, so it is no longer an independent company and doesn't belong in
  // a startup/growth showcase (Marvell is already listed here). Its old celestial.ai
  // domain now redirects to marvell.com/ai.html. Marvell kept the Photonic Fabric
  // optical-interconnect line; if that work is worth covering, cover it under Marvell.
  {
    id: "flexiv-robotics",
    name: "Flexiv",
    city: "Santa Clara",
    category: "robotics",
    stage: "growth",
    tagline: "AI-powered collaborative robots that can handle unstructured tasks — think assembly, polishing, and precision handling that used to require a human. $201M raised; deployed on factory floors at Apple and automotive suppliers.",
    color: "#0EA5E9",
    url: "https://flexiv.com",
    employeesNote: "~300 employees",
  },
  {
    id: "stellar-cyber",
    name: "Stellar Cyber",
    // Current California office and press-release dateline are in San José.
    // https://stellarcyber.ai/company/contact-us/
    city: "San José",
    category: "security",
    stage: "growth",
    tagline: "Open XDR security platform that combines data from endpoints, networks, identity systems, and cloud services for security teams and managed security providers.",
    color: "#0F766E",
    // Use the public documentation while the company site's certificate is expired.
    url: "https://docs.stellarcyber.ai/GettingStarted/Home.htm",
    employeesNote: "",
  },
  {
    id: "openai",
    name: "OpenAI",
    city: "Mountain View",
    category: "software",
    stage: "growth",
    // TMG Partners confirms the lease term and approximate square footage.
    // https://www.tmgpartners.com/index.php/news/openai-signs-10-year-lease-439000-sqft-mountain-view-campus
    // https://openai.com/index/accelerating-the-next-phase-ai/
    tagline: "The company behind ChatGPT and the GPT model series signed a 10-year lease for roughly 439,000 square feet at 350 and 380 Ellis Street in Mountain View. In March 2026, it announced $122 billion in funding commitments at an $852 billion post-money valuation.",
    color: "#10A37F",
    url: "https://openai.com",
    employeesNote: "",
  },
];

// ---------------------------------------------------------------------------
// Recently funded South Bay startups — verified Q4 2025 – Q4 2026
// ---------------------------------------------------------------------------

export interface RecentlyFunded {
  id: string;
  name: string;
  // Headquarters city in Santa Clara County. An explicit company HQ statement
  // takes precedence over a legal-notice or correspondence address.
  city: string;
  category: TechCategory | "medtech" | "eda";
  round: string;
  // Amount raised in the named round. Prefix a published ceiling with "Up to"
  // to show it on the card and exclude it from the annual total raised.
  // Use "Undisclosed" for cumulative funding, offering targets, or interim sales.
  amount: string;
  // Funding announcement date, not the coverage or correction date.
  // ISO YYYY-MM-DD; use YYYY-MM-01 when only the month is known.
  date: string;
  tagline: string;
  color: string;
  url: string;
}

export const RECENTLY_FUNDED: RecentlyFunded[] = [
  // Note: Signos ($20M Series B, May 2026) was dropped — HQ is Burlingame
  // (San Mateo County / mid-Peninsula), not the South Bay. Was mislabeled
  // "Palo Alto." If coverage ever extends north of Redwood City, re-add.
  // Note: Ent ($100M seed, June 2026) was dropped — HQ is San Francisco, not
  // the South Bay. Was mislabeled "Santa Clara." Founder Elias Manousos's
  // profile and the launch coverage (SecurityWeek, SiliconANGLE) all place it
  // in SF. Far north of Redwood City; out of coverage.
  // Note: Fireworks AI ($1.5B Series D, July 2026) and Cognichip ($60M Series A,
  // April 2026) are both Redwood City / San Mateo County — north of the Santa
  // Clara County line every other entry here sits inside. Out of coverage
  // unless the footprint explicitly expands.
  // Note: ChipAgents' HQ was resolved 2026-08-03 — it IS in coverage, and both
  // its 2026 entries below stay. An older note here called the HQ "disputed"
  // (Santa Barbara / Goleta per Sacra and the Pacific Coast Business Times) and
  // said the company was deliberately excluded, which had already gone stale —
  // the Feb Series A1 entry was in the list. Primary sources now agree: the
  // July 29 2026 Series A2 release carries a "Santa Clara, Calif." dateline and
  // its boilerplate reads "headquartered in Santa Clara, California," and the
  // company's own careers page lists HQ at 6280 America Center Drive, Suite 200,
  // San José, with Goleta as a separate R&D office. The Pacific Coast Business
  // Times — the Santa Barbara paper whose coverage anchored the old exclusion —
  // now writes that ChipAgents "is headquartered in Santa Clara but was founded
  // and still houses major operations in Goleta." Keep BOTH the A1 ($50M, Feb)
  // and A2 ($60M, Jul) entries: those are separate raises of new money on the way
  // to $134M cumulative, not one round restated like the Upscale AI case noted
  // further down.
  // Note: Array Labs ($21M strategic round anchored by Mitsubishi Electric,
  // announced July 27–28 2026; mass-manufacturable space-based radar) is NOT
  // here despite AlleyWatch's weekly roundup filing it under "Palo Alto." The
  // city labels conflict and the most recent primary sources both point out of
  // coverage: the company's own July announcement page datelines Redwood City,
  // California, and its federal SAM.gov entity registration lists 889 Winslow
  // St, Redwood City. Only the older January Series A press release carries a
  // "PALO ALTO, Calif." dateline, and the company's own boilerplate says just
  // "Based in Silicon Valley." Redwood City is San Mateo County — the same line
  // that already excludes Fireworks AI and Cognichip above. Out of coverage
  // unless a primary source puts the HQ back inside Santa Clara County.
  // Note: Katalyze AI ($10.5M seed, July 6 2026; agentic OS for pharma) is NOT
  // here despite FinSMEs and TechStartups both labeling it "Mountain View." The
  // company's own announcement and About page place it in San Francisco (with a
  // second office in Toronto), and BetaKit describes it as an SF startup with
  // SF-based CEO Reza Farahani. Aggregator city labels are wrong here — out of
  // coverage. Do not add from the "Mountain View" tag alone.
  // Note: Naïve's city labels conflict — the techstartups.com roundup files it
  // under "Menlo Park" (San Mateo County, out of coverage). Primary sources win
  // and all agree on Palo Alto: the company's own funding press release carries
  // a "PALO ALTO, CA" dateline and calls itself "a Palo Alto-based AI lab," and
  // SiliconANGLE's and Pulse 2's independent write-ups both say Palo Alto. Same
  // aggregator-label problem as the Katalyze AI and Array Labs notes above, but
  // resolving the opposite way — in coverage.
  // Note: Volta is tri-headquartered and its own Business Wire release datelines
  // "LONDON, PALO ALTO, Calif. and NEW YORK" — Palo Alto is one of three co-equal
  // HQs, not the single HQ the rest of this list is judged on. Kept in coverage
  // because a primary source puts an HQ inside Santa Clara County and the
  // company's own site lists Palo Alto first among its offices; that is the
  // opposite of the Fireworks AI / Cognichip / Array Labs cases, where primary
  // sources put the only HQ in San Mateo County. Do not re-litigate from the
  // London or New York datelines alone.
  // Note: Whatnot ($545M Series G at a $20B valuation, announced Aug 7 2026 —
  // by dollars the largest "South Bay" round of the week) is NOT here, despite
  // the techstartups.com Aug 10 roundup filing it under "Palo Alto." No primary
  // or independent source supports that city: Wikipedia's infobox reads "Los
  // Angeles, California," the article says the company "was incorporated in
  // Delaware but is based in Marina Del Rey, California," and the corporate
  // directories agree on 578 Washington Blvd, Marina del Rey. That is Los
  // Angeles County — not adjacent to coverage the way the San Mateo County
  // exclusions above are. Same aggregator-mislabel problem as Katalyze AI and
  // Array Labs. Do not add from a roundup's "Palo Alto" tag alone.
  // (whatnot.com/terms and /careers return 403 to automated fetches — that's a
  // deliberate block, so it was left alone rather than worked around.)
  // Note: CodeRabbit ($143M Series C at a $1.5B valuation, announced Aug 12
  // 2026; AI code review) is NOT here despite the techstartups.com Aug 12
  // roundup filing it under "Mountain View." Nothing else agrees, and the
  // disagreement doesn't even resolve to one city: the company's own Business
  // Wire release and every write-up off it (Reuters/SRN, Verdict, TechFunding
  // News) call it San Francisco-headquartered, while the corporate directories
  // — ZoomInfo, Crunchbase — put HQ in Walnut Creek. San Francisco and Contra
  // Costa County are both out of coverage, so the entry fails either way and
  // the only source placing it inside Santa Clara County is the aggregator tag.
  // Same class as Katalyze AI and Array Labs. Do not add from the roundup alone.
  // Owner's $240M Series D (Aug 28, 2026) is excluded: the company's own
  // recruiting page explicitly identifies its HQ as San Francisco.
  // https://media.owner.com/watch/role-creative-director
  // Its Platform Terms list a Palo Alto contact/correspondence address, not
  // a headquarters. That address previously led to an incorrect inclusion.
  // https://www.owner.com/platform-terms (sections 20.3, 20.5 and 21.6)
  // Rechecked October 17, 2026; see docs/qa/2026-10-17-0207-fact-check.md.
  // Note: the Aug 27 - Sep 2 2026 sweep of the daily small-round feeds (the
  // seed / sub-$25M tier the weekly roundups skip) surfaced no Santa Clara
  // County companies at all — the week's Bay Area rounds were San Francisco
  // (AusperBio, CivilGrid, Hike Medical, SciFin, Tripo AI) and Redwood City
  // (N-Power Medicine). Recorded so the next cycle doesn't re-walk the same
  // five days expecting a gap in the list.
  // Note: the Aug 2026 small-round sweep — the seed / sub-$25M tier the big
  // weekly roundups skip, which is where this list's real differentiation sits —
  // surfaced three stealth exits and none of them are in coverage. Recorded so
  // the next cycle doesn't re-verify the same three:
  //   • Actualyze AI ($7M seed, Aug 3 2026; enterprise AI governance layer).
  //     Its own PR Newswire release datelines Pasadena and the boilerplate says
  //     Pasadena. Los Angeles County. The Morado Ventures / AME Cloud (Jerry
  //     Yang) cap table reads South Bay, but investors are not an HQ.
  //   • June AI ($20M pre-seed led by Marc Benioff's TIME Ventures, Aug 3 2026).
  //     New York City — the GlobeNewswire release and every write-up agree.
  //   • Arrakis ($38M out of stealth, Jul 22 2026; industrial AI agents).
  //     London and Paris, expanding to New York and the Middle East.
  // Note on River AI's round label: the Business Wire release says only "$1.1
  // billion in funding" and names no series, so this is filed as a Venture
  // Round rather than inventing a letter. Crunchbase's weekly roundup guessed
  // "Seed/Series A"; the primary source doesn't say, so neither do we.
  // Note on Groq's city: the aggregators file the August round under "Mountain
  // View" and Wikipedia's infobox still says the same, but that address (400
  // Castro St) is stale. Groq LLC's SEC Form D filed 2026-07-24 gives 2700
  // Zanker Road, Suite 150, San José 95134 as both business and mailing
  // address, and EDGAR's entity record matches. San José is in coverage either
  // way, so this is a precision fix rather than an include/exclude call — the
  // SCC_SPOTLIGHT entry above was corrected to match. Groq's own release
  // datelines "San Francisco, CA"; that is announcement issuance, not an HQ
  // claim, and its boilerplate names no city.
  // Note on the round label: "Series A" is the company's own headline for a
  // ten-year-old company that had already raised well over $1B, which reads
  // oddly, but the primary source says Series A and that is what is recorded.
  // TechCrunch and Bloomberg describe it only as a funding round.
  // Etched's Aug 18 raise is NEW money four weeks after the July 23 Series C —
  // two distinct rounds at two distinct valuations ($10.3B then $21B), so both
  // entries stay (same call as the ChipAgents A1/A2 pair above, not the Upscale
  // AI restatement case). Round is recorded as "Venture Round": Etched's own
  // release assigned no letter, and only secondary coverage calls it a Series D.
  // ── Week of Aug 17–24 2026 ──────────────────────────────────────────────
  // Note: Rillet ($100M Series C at a $1B valuation led by ICONIQ, announced
  // Aug 19 2026) is NOT here despite AlleyWatch's weekly roundup filing it
  // under "Palo Alto, CA." Every other source puts the HQ in New York, with
  // offices in San Francisco and Barcelona — techstartups' own roundup the
  // same week lists it as San Francisco, and TechCrunch's write-up carries no
  // South Bay claim. Same aggregator-label problem as the Katalyze AI and
  // Array Labs notes above. Out of coverage; do not add from the "Palo Alto"
  // tag alone.
  // Note: Rundoo ($30M Series B, Aug 19) and Twin1 AI ($20M seed, Aug 20) both
  // appear in roundups near the South Bay entries but are Redwood City and San
  // Mateo respectively — San Mateo County, the same line that excludes
  // Fireworks AI and Cognichip above.
  // Note on Palona's city: the funding coverage (SiliconANGLE, FinSMEs) and the
  // 2025 seed coverage all say "Palo Alto," but the company's own Aug 17 2026
  // release datelines "LOS ALTOS, Calif." and its boilerplate names no city.
  // Both are Santa Clara County, so this is a precision fix rather than an
  // include/exclude call — same handling as the Groq city note above.
  // Note on Also: the Aug 19 Series D is NEW money, not a restatement of the
  // March 31 Series C — different letter, different amount, and TechCrunch's
  // headline reads "raises another $150 million" against a $455M cumulative
  // total. Both entries stay (the ChipAgents A1/A2 and Etched calls above).
  // Note on the Aug 25–30 2026 sweep: SiFly, Agentrys, and Corvus Robotics are
  // the in-coverage rounds added below. Recorded so the next cycle doesn’t
  // re-verify the same three near-misses:
  //   • Instinct ($250M Series B at $2.5B, announced Aug 26 2026; consumer AI
  //     assistant) is San Francisco. Founder Noah Shinn’s operating entity is
  //     Spear Street Technology, an SF company, and SiliconANGLE, Qz, and the
  //     TechCrunch write-up all say SF. No source places it in coverage.
  //   • Lambda’s $926M senior secured term loan B (closed Aug 28 2026) is a
  //     San José company and in coverage geographically, but it is debt, not an
  //     equity round — every one of the ~100 entries here is venture equity or a
  //     convertible, and a $926M GPU-purchase facility would swamp the derived
  //     "Raised in …" total that TechnologyView computes off this list. Left out
  //     on kind, not on geography. (FinSMEs headlined it "$962M"; the company’s
  //     own release and Bloomberg both say $926M. The aggregator has a typo.)
  //   • PATH (undisclosed round, Aug 26 2026) is Fremont — Alameda County, the
  //     same out-of-coverage call as the San Mateo County exclusions above.
  // Note on the Sep 1-6 2026 sweep: Visko and Guickly are the in-coverage
  // rounds added below. The near-miss recorded so the next cycle doesn't
  // re-verify it:
  //   • Gimlet Labs ($300M Series B at $3B, Sep 4 2026) is San Francisco per
  //     Bloomberg and the company's own release. Out of coverage.
  //   • The Sep 3 and Sep 4 daily funding roundups carried no Santa Clara
  //     County rounds at all.
  // Note on the Sep 3–7 2026 sweep: TabaPay is the one in-coverage round,
  // and its city label needed resolving before it could be added. FinSMEs,
  // PitchBook, and ZoomInfo all file TabaPay under Mountain View (ZoomInfo
  // gives 605 Ellis St), but both primary sources say Palo Alto: the funding
  // release issued through FTV Capital datelines "PALO ALTO, Calif. —
  // September 2, 2026," and the company's California DFPI money-transmitter
  // license (ID 2769, TabaPay Payment Services, LLC) lists 450 Cambridge Ave,
  // Palo Alto. Same aggregator-label problem as Katalyze AI and Naïve, and it
  // resolves in coverage either way — Mountain View and Palo Alto are both
  // Santa Clara County — so the only thing at stake was which city the card
  // names. Primary sources win: Palo Alto.
  // Near-misses recorded so the next cycle doesn't re-verify them:
  //   * WindBorne Systems ($37M Series B, Aug 5 2026; long-duration sensing
  //     balloons feeding the WeatherMesh forecast models) is NOT here despite
  //     FinSMEs calling it "Palo Alto, CA-based." The company's own
  //     announcement datelines "Redwood City, CA" and says only that WindBorne
  //     was founded in Palo Alto — past tense, a founding story, not an HQ.
  //     Redwood City is San Mateo County, the same line that already excludes
  //     Fireworks AI, Cognichip, and Array Labs. Out of coverage unless a
  //     primary source moves the HQ back across the county line.
  //   * Thinking Machines Lab (reported ~$1B round in talks at a $40B
  //     valuation, Sep 3 2026) is San Francisco, and a round in talks is not a
  //     closed round. Out on both counts.
  // Note on the Sep 7-8 2026 sweep: no in-coverage round surfaced. The daily
  // funding roundups for both days carried zero Santa Clara County companies
  // (Sep 7: Pixxel, Jet Zero, Navana.ai, Cato, Jaipur Robotics; Sep 8: Mistral
  // AI, Stoke Space, ARC Ride, Hope Care, Fundly.ai, Veridue, Outline, Gaia,
  // sci2sci, Iztri — all international or out of state). One near-miss, recorded
  // so the next cycle doesn't re-verify it:
  //   * Clipto ($15M at a $250M post-money valuation, announced Aug 31 2026;
  //     on-device search across a user's own video, audio, and image library) is
  //     NOT here despite AlleyWatch's 9/8 weekly roundup filing it under "Palo
  //     Alto" and Crunchbase giving 425 Page Mill Rd. The primary source for
  //     THIS round is the company's own WebWire release, and it datelines "San
  //     Francisco - Monday, August 31, 2026"; TechCrunch's independent write-up
  //     the same day calls Clipto "San Francisco-headquartered." An older
  //     Clipto release does dateline Palo Alto (GlobeNewswire, Jan 5 2026), but
  //     it announces no amount, and the newer primary source wins on a moved HQ
  //     — the same call the Array Labs note above makes in the same direction.
  //     Out of coverage. Two further reasons not to add it on a later "Palo
  //     Alto" tag alone: the Aug 31 date sits inside the Aug 27 - Sep 2 window
  //     already swept above, and the $250M valuation appears in both the January
  //     and the August announcements, so a second entry would risk restating one
  //     raise the way the Upscale AI entry did.
  // Note on the Sep 9 2026 sweep: no in-coverage round surfaced. The day's
  // funding roundup carried zero Santa Clara County companies (Cognition AI and
  // VideoGen are San Francisco; Algomatic Dynamics, QNu Labs, CloudNC, Limetax,
  // Carrum Mobility, ZeroRisk, Tanda, and Allogenetics are all international).
  // Nothing new against the Clipto near-miss recorded just above either.
  // Note on the Sep 9-10 2026 sweep: Cylake's $245M convertible note is the one
  // in-coverage round, and it is a late catch rather than a new day's news. The
  // company's own GlobeNewswire release datelines "SUNNYVALE, Calif., Sept. 08,
  // 2026" — inside the Sep 7-8 window swept above — but it did not reach the
  // daily roundups until Sep 9, which is why the earlier pass recorded that
  // window as empty. Sweeping a date range by announcement date alone misses
  // releases that surface a day late; check the following day's roundup against
  // the prior window before calling it closed. Near-misses recorded so the next
  // cycle doesn't re-verify them:
  //   * Lightfield ($47M Series A led by a16z, Sep 9 2026; AI-native CRM) is San
  //     Francisco — its own PR Newswire release, SiliconANGLE, and Unite.AI all
  //     agree. The techstartups roundup lists no city at all for it.
  //   * The rest of the Sep 9 roundup is out of coverage: Harvey and Euno are
  //     San Francisco, Solstice Oncology is Boston, Clay/Savvy Wealth/WINT are
  //     New York, Perry Weather is Dallas, CloudNC is London.
  //   * The Sep 10 roundup carried no US Bay Area rounds at all (Metacognition
  //     AI is Adelaide, DYU and SinapisAI and Huani and ELEHEAR are China,
  //     HeyDiga is Madrid, KVector is Birmingham, Bynario is Milan, Medteria is
  //     Fukuoka, and Wyre AI is the Washington DC area).
  // Note on the Sep 11-14 2026 sweep: Piston's $15M Series A is the one
  // in-coverage round, and like Cylake it is a late catch. The company's own
  // ACCESS Newswire release went out Sep 10 — the day the roundup above was
  // recorded as carrying no US Bay Area rounds — but it never reached the daily
  // roundups at all; it surfaced through FinSMEs and the wire mirrors on Sep
  // 11. HQ is Cupertino on two primary sources, not an aggregator label: the
  // Sep 10 release's own boilerplate ends "The company is headquartered in
  // Cupertino, California," and the June 2025 seed release datelines
  // "CUPERTINO, CA / ACCESS Newswire / June 10, 2025" (with operations hubs in
  // Lehi, Utah and Kolkata, India — offices, not the HQ). That 2025 seed
  // ($6.1M led by Spark Capital plus a $1.4M PearX pre-seed) predates this
  // list's window and is not entered separately; the $22.5M total in the
  // tagline is the company's own figure and includes it.
  // Near-misses recorded so the next cycle doesn't re-verify them:
  //   * The Sep 11 and Sep 14 daily roundups carried no Santa Clara County
  //     rounds (Sep 11: Kinetix AI, AIDIN Robotics, Provilac, nocall.ai,
  //     Enigmata, Yuedian, Furo, Blue Farm, 9lione, EdTechX — Nashville and
  //     international; Sep 14: Qupital, Tandem Health, Fortaegis, Chift, Aeon,
  //     UniqYou — all international).
  //   * Crunchbase's Sep 5-11 top-ten list is all out of coverage: Cognition,
  //     Motive, and Harvey are San Francisco; Encoded Therapeutics is South
  //     San Francisco; Celero Communications is Laguna Beach; the rest are out
  //     of state.
  //   * Intermezzo ($10M, Sep 10 2026; global payroll infrastructure) is Menlo
  //     Park — San Mateo County, the same line that excludes Fireworks AI,
  //     Cognichip, and WindBorne.
  // Fact-check 2026-09-14: the tagline originally said Piston "replaces the
  // card with a QR code" — piston.com says the mobile app is the primary flow
  // and QR/authorization codes are fallbacks at legacy sites; reworded.
  {
    id: "piston",
    name: "Piston",
    city: "Cupertino",
    category: "fintech",
    round: "Series A",
    amount: "$15M",
    date: "2026-09-10",
    tagline:
      "Commercial trucking still buys most of its fuel on plastic fleet cards that get skimmed, shared, and swiped for things that aren't diesel. Piston, a Cupertino startup founded by two former fleet operators, Vikram Sekhon and Shivam Shah, replaces the card with its mobile app: the driver picks the station and pump in the app, Piston checks the driver, vehicle, location, and fleet rules before the pump unlocks, and the fleet owner sees every gallon in real time. The $15M Series A, led by FPV Ventures with existing backers Spark Capital and Pear VC, brings total funding to $22.5M and follows a year in which payment volume grew eightfold, the merchant network grew fortyfold, and retention held at 98%. The network now works at more than 2,000 stations in 48 states, with point-of-sale integrations certified for over 95% of the country's merchant fuel sites. Two new products ship with the round — Piston Guard, which flags or blocks suspicious transactions before they complete, and an analytics agent that reads a fleet's spending patterns for it — and the stated plan is coverage in every U.S. region within 18 months, then payments beyond fuel across the rest of logistics.",
    color: "#9A1C1F",
    url: "https://www.accessnewswire.com/newsroom/en/banking-and-financial-services/piston-raises-15-million-to-scale-the-infrastructure-layer-for-logis-1218633",
  },
  // Note on the Sep 15 2026 sweep: Maven Robotics and Buildcheck are the two
  // in-coverage rounds added below, and both are late catches from AlleyWatch's
  // 9/14 weekly roundup rather than new-day news — the daily roundups for Sep
  // 9-10 never carried either. Same lesson as the Cylake and Piston notes
  // above: check the following week's roundup against the prior window.
  //   * Maven Robotics is Santa Clara on the primary source: its own Sep 10
  //     GlobeNewswire release datelines "SANTA CLARA, Calif." and the boilerplate
  //     ends "Maven is headquartered in Santa Clara, California."
  //   * Buildcheck's city needed resolving. AlleyWatch and CB Insights say Palo
  //     Alto (94306); the company's own Sep 9 GlobeNewswire release datelines
  //     "San Francisco" and its boilerplate names no city, only "Founded at
  //     Stanford University" (a founding story, not an HQ — the WindBorne rule).
  //     The tiebreaker is company-authored: Buildcheck's own LinkedIn company
  //     page lists Headquarters "Palo Alto, CA" and Palo Alto as its one
  //     "Primary" location, and its structured-data address block says the
  //     same. That is the company describing itself, not an aggregator tag, so
  //     it is closer to the Owner case's missing "primary source (a contact
  //     page)" than to Katalyze AI. In coverage as Palo Alto. If a later
  //     release datelines Palo Alto, this note can be simplified.
  //   * Euno ($23M Series A, Sep 9 2026) stays OUT despite AlleyWatch's 9/14
  //     weekly roundup filing it under "Sunnyvale, CA" and the company's own PR
  //     Newswire release datelining "SUNNYVALE, Calif." The same release's
  //     boilerplate says "Euno is based in San Francisco and Tel Aviv," and the
  //     boilerplate is the HQ claim — a dateline is announcement issuance (the
  //     Groq note above). The Sep 9 sweep note further down already records it
  //     as San Francisco; this adds the Sunnyvale dateline so it isn't
  //     re-litigated from the weekly roundup's tag.
  //   * Fab2 (formerly Atomic Semi; $500M Series A at $3.7B, Sep 9 2026) is
  //     Texas — the company moved its HQ there with the July rename.
  //   * The rest of AlleyWatch's 9/14 weekly is out of coverage (Cognition,
  //     Harvey, Moonwalk, Poseidon Aerospace, Lightfield, VideoGen are San
  //     Francisco; Graph AI is Pleasanton; Celero is Laguna Beach; Positron is
  //     Reno), and it files Piston under "San Francisco" — wrong, see the
  //     Cupertino primary sources in the Sep 11-14 note above.
  //   * The Sep 15 daily roundups (techstartups: EUCLYD, ENCOS, Nutshell
  //     Therapeutics, Yincheng, Kangwei Vision, Starroad, DeepKernel, Yoom,
  //     Circuits Integrated Hellas, Ocean; AlleyWatch 9/14 daily: Highstock,
  //     UrgentIQ, Pave Finance, Rogo) carried no Santa Clara County rounds —
  //     all international or New York. VC News Daily's Sep 13-14 items (TAR,
  //     Thyme Care, Impossible Objects, HiBob, Upwind, Fluidstack, Crusoe) are
  //     out of coverage; its TabaPay and Lyte items are the rounds already
  //     entered below.
  // Note on the Sep 15-16 2026 sweep: Delos Data and VerifAIX are the two
  // in-coverage rounds added below.
  //   * Delos Data is Palo Alto on two primary sources. Its own Sep 15 PR
  //     Newswire release datelines "PALO ALTO, Calif." (the boilerplate names
  //     no city, so the dateline alone would not settle it — the Groq rule),
  //     and the tiebreaker is company-filed: the California Secretary of State
  //     record for Delos Data Inc. lists its principal address at 640 Santa
  //     Rita Ave, Palo Alto 94301. That is the company describing itself, the
  //     same bar Buildcheck's LinkedIn HQ cleared above. EE Times (May 27 2026)
  //     and FinSMEs also say Palo Alto. The techstartups headline calls the
  //     founders "Intel veterans"; the release itself says only that the team
  //     has "shipped data center silicon and systems at scale for two decades,"
  //     so the card leans on the release's wording and names Pat Gelsinger as
  //     an investor via Playground, which the release quotes directly.
  //   * VerifAIX's city comes straight from the company: verifaix.com's footer
  //     and About page give "10080 N. Wolfe Road, Suite 200, Cupertino,
  //     California 95014" as headquarters, and FinSMEs files it under
  //     Cupertino. The round was covered mostly by Indian outlets (Entrackr,
  //     Inc42, Indian Startup News — Endiya Partners is a Hyderabad fund), and
  //     the "engineering teams across the US, India and Israel" line is where
  //     the teams sit, not the HQ. A $5M seed for a 2024 chip-verification
  //     startup is exactly the small-round tier the Tech tab is meant to catch.
  //     Several outlets summarize the founders' backgrounds as Intel / SiFive /
  //     Synopsys / Apple / Cadence / IBM Research, but no source I read states
  //     it per person and verifaix.com/about lists no prior employers, so the
  //     tagline stays at the company's own "AI researchers and silicon design
  //     and verification architects."
  // Near-misses recorded so the next cycle doesn't re-verify them:
  //   * Noetive ($41M seed led by Eclipse, Sep 16 2026; industrial world
  //     models) — techstartups lists no HQ and Eclipse is a Palo Alto fund,
  //     but the company's own release on noetive.ai datelines "SAN FRANCISCO,
  //     Calif." Out of coverage.
  //   * TypeSafe AI ($40M seed led by DCVC, Sep 16) is San Francisco per
  //     techstartups. Factory ($200M at $5B, Sep 15) is San Francisco. Exein
  //     ($270M) is Rome; Euclyd ($231M) is Dutch.
  //   * FinSMEs' Sep 16 US list is otherwise out of coverage (Expanse, Ferry
  //     Health, Thatch — San Francisco; Sling Therapeutics — Ann Arbor; Ayble,
  //     Nix Biosensors — Boston; Kairon Health, Profound — New York; Climb —
  //     Dallas; Payment Nerds — Nashville). AlleyWatch's 9/15 daily is all New
  //     York (Profound, Fin.com, Liquid Compute, BoomerangHR, Kickback Soccer
  //     Media, ScoringFactory). techstartups' Sep 16 roundup is six Chinese
  //     companies plus CADDi (Tokyo), iGii (Scotland), TypeSafe, and Noetive.
  // Note on the Sep 16-17 2026 sweep: Rune and Viabot are the two in-coverage
  // rounds added below.
  //   * Rune's city needed resolving the Owner way. Its own Sep 16 Business
  //     Wire release datelines "SAN FRANCISCO" and the "About Rune" boilerplate
  //     names no city, so neither settles it (dateline = issuance, the Groq
  //     rule). The tiebreaker is company-authored: rune.energy's own site
  //     footer gives "480 Ellis St, Mountain View, CA 94043" as its address —
  //     the company describing itself, the same bar Owner's Platform Terms and
  //     VerifAIX's footer cleared. techstartups' Sep 16 roundup also files it
  //     under Mountain View. In coverage as Mountain View. SiliconANGLE notes
  //     the legal entity is Liitto Technology Inc. The "three continents" fleet
  //     figure on the homepage is marketing copy; the card uses the release's
  //     and Fast Company's numbers (80+ MW contracted, 1+ GW pipeline, ~1 MW
  //     operating across Texas and California) instead.
  //   * Viabot is Santa Clara on both primary sources: its own Sep 17 PR
  //     Newswire release datelines "SANTA CLARA, Calif." and the boilerplate
  //     opens "Headquartered in Santa Clara, Calif." FinSMEs agrees. The 2021
  //     $6.1M seed the boilerplate mentions predates this list's window and is
  //     not entered separately; the $43M total is the company's own figure and
  //     includes it. Card links viabot.com rather than the wire release so the
  //     logo resolver reads the company's own domain (the TabaPay lesson).
  // Near-misses recorded so the next cycle doesn't re-verify them:
  //   * Hang Ten Systems ($53M second seed led by Xora, Sep 16 2026; Vishal
  //     Sikka's enterprise-AI services company) is Menlo Park per TechCrunch
  //     and SiliconANGLE — San Mateo County, the line that excludes Fireworks
  //     AI, Cognichip, WindBorne, and Intermezzo. Jerry Yang on the board and
  //     Lip-Bu Tan / Sanjay Mehrotra on the cap table read South Bay, but
  //     investors are not an HQ (the Actualyze AI rule).
  //   * Arcee AI ($150M+ Series B at $1B+, Sep 16) is San Francisco per
  //     SiliconANGLE and Fortune. Footprint ($25M Series B), Stuut ($67.6M),
  //     Evvy ($40M), and Tare ($13.25M) on AlleyWatch's 9/16 daily are all New
  //     York. Impulse Space ($308M) is Redondo Beach; Sling ($123M) is Ann Arbor.
  //   * techstartups' Sep 17 roundup carried no US rounds at all (D-Robotics,
  //     Facilo, Treble, Tusk IC, MicroLub, ARK, syte, Creem, DheyaTech, Health
  //     Force — all international). FinSMEs' Sep 17 US list is otherwise out
  //     of coverage (Kastle, Mainstay — San Francisco; Mind, Ravel — Seattle;
  //     Vantora — Santa Monica; Overfuel, Hello Haven, Adaptive, Rapta, R3
  //     Lithium — out of state).
  //   * Crunchbase's Sep 12-18 top ten publishes Friday Sep 18 — not yet
  //     swept; check it next cycle along with AlleyWatch's 9/21 weekly against
  //     the Sep 14-18 window (the Cylake / Piston / Maven late-catch habit).
  // Note on the Sep 17-18 2026 sweep: Gaia Dynamics and Ayar Labs' Series E
  // extension are the two in-coverage rounds added below. Crunchbase's Sep
  // 12-18 top ten had not published by this pass (its venture section still
  // topped out at the Sep 11 list); its Sep 17 "5 Interesting Startup Deals"
  // carried Viabot, already entered, and nothing else in coverage.
  //   * Gaia Dynamics is Palo Alto on the company's own words, not a tag: its
  //     Sep 16 PR Newswire release datelines "PALO ALTO, Calif." AND says in
  //     the body "is headquartered in Palo Alto, California," and the privacy
  //     policy on gaiadynamics.ai gives "Gaia Dynamics Corp. 195 Page Mill Rd.
  //     Suite 115, Palo Alto, CA 94306" — the same company-authored bar Owner,
  //     VerifAIX, and Rune cleared. (Its terms page names San Francisco only
  //     as the arbitration venue, which is a forum clause, not an HQ.) VC News
  //     Daily's Sep 17 list also files it under Palo Alto. This is NOT the
  //     "Gaia" in the Sep 8 techstartups roundup recorded as out of coverage
  //     above — different announcement, different week. A $7M seed for a
  //     2024 startup is the small-round tier the tab exists for.
  //   * Ayar Labs' $150M is a late catch: its own release datelines "SAN
  //     JOSE, Calif. — Sept. 10, 2026," but the round surfaced through the
  //     daily feeds only on Sep 17 (VC News Daily) — the Cylake / Piston
  //     habit again. It is an EXTENSION of the March Series E, not a new
  //     letter, and it is NEW money: the company's own headline is "expands
  //     2026 funding to $650 million" against the $500M closed in March, and
  //     SiliconANGLE calls it "$150M in additional Series E funding." Same
  //     call as ChipAgents A1/A2, Etched, and Cylake — two raises, two
  //     entries — and the opposite of the Upscale AI restatement. The March
  //     entry further down stays. Recorded as "Series E extension" because
  //     that is what the primary source says; no valuation was disclosed for
  //     the extension, so the card doesn't carry one. Shares the committed
  //     ayar-labs logo via SHARED_LOGO_GROUPS rather than resolving twice.
  // Near-misses recorded so the next cycle doesn't re-verify them:
  //   * VC News Daily's Sep 17 list is otherwise out of coverage (Kastle,
  //     Noetive, BackOps, Ferry Health, Factory — San Francisco; MIND, Ravel,
  //     Buywander — Seattle; Impulse Space — Redondo Beach; Ayble — Boston;
  //     Hello Haven — Park City; Adaptive — New York; Rapta — Lake Oswego).
  //   * techstartups' Sep 18 roundup carried no Bay Area rounds at all
  //     (Crusoe — Denver; AVAVA — Boston; Ryft — Manchester; dtcpay —
  //     Singapore; Arcos — Munich; EVAS Intelligence, Zhongke Guosheng,
  //     Arclight Quantum, Xili Optoelectronics, Shutu — China). Its Sep 17
  //     VC roundup is the same names as VC News Daily plus Nex (San
  //     Francisco), Mazama Energy (Dallas), and Qubot (China).
  //   * FinSMEs' Sep 18 US list is out of coverage (Embra AI, Nex, Raindrop —
  //     San Francisco; Tempo Therapeutics — San Diego; TigerByte — DC;
  //     Antfly — Portland; Robigo — Cambridge; Fize Medical, Magentic — New
  //     York; TowerNorth — Canonsburg; Phigenics — Warrenville). Comp AI
  //     ($34M Series A, Sep 17) is Miami.
  //   * AlleyWatch's 9/17 daily is New York only (Adaptive, Polyphron,
  //     Notes.fm). Its 9/21 weekly and Crunchbase's Sep 12-18 top ten are
  //     still the two lists to check next cycle against the Sep 14-18 window.
  // Note on the Sep 18-21 2026 sweep: Nex and Terragrit are the two in-coverage
  // rounds added below, and both are late catches against the Sep 14-18
  // window rather than new-day news — the two lists the prior pass deferred
  // (AlleyWatch's 9/21 weekly, Crunchbase's Sep 12-18 top ten) surfaced them.
  //   * Nex's city labels conflict three ways and the primary source settles
  //     it. FinSMEs and Crunchbase file the $150M round under San Francisco;
  //     AlleyWatch's 9/21 weekly files it under San José; the company's own
  //     Sep 17 announcement on nexplayground.com carries no dateline city and
  //     its boilerplate names none. The tiebreaker is company-authored: the
  //     privacy policy on nexplayground.com names the data controller as
  //     "NEX Team Inc., 333 W San Carlos St, Suite 600, San José, CA 95110" —
  //     the same bar Owner's Platform Terms, Rune's footer, and Gaia Dynamics'
  //     privacy policy cleared — and CB Insights independently lists the same
  //     address. In coverage as San José. The company announces more than
  //     $150M in combined Series E equity and a JPMorgan credit facility,
  //     without disclosing the split. Keep the package figure in the tagline,
  //     but record the Series E amount as "Undisclosed" so the blended total
  //     cannot inflate TechnologyView's equity-funding sum. A lettered round
  //     alongside debt does not make the debt venture equity (the same rule
  //     that keeps GMI Cloud's $445M credit facility out of its amount).
  //     Primary source rechecked 2026-10-02:
  //     https://www.nexplayground.com/blog/nex-raises-150-million-global-expansion
  //   * Terragrit is a strategic investment with no amount disclosed —
  //     recorded as "Undisclosed" on the SiMa.ai / Micron precedent further
  //     down. Its city needed the LinkedIn-and-exhibitor-profile route: the
  //     Sep 17 PR Newswire release datelines NEW YORK (issuance, the Groq
  //     rule) and its boilerplate names no city; terragrit.com has no
  //     contact, terms, or privacy page and no address anywhere in its
  //     markup; EDGAR has no Form D; Crunchbase says San Francisco; a
  //     Nevada/Florida registered-agent address belongs to the agent, not the
  //     HQ. Two company-authored sources agree on Santa Clara: the company's
  //     own LinkedIn page gives 5201 Great America Pkwy, Suite 320, Santa
  //     Clara, and its SME Advanced Manufacturing Showcase exhibitor profile
  //     for CES 2026 reads "Headquartered: Santa Clara, Calif." FinSMEs
  //     agrees. In coverage as Santa Clara. (A City of Santa Clara new-business
  //     listing PDF for Jun-Jul 2026 appears to carry a Terragrit row, but the
  //     city's site returns 403 to automated fetches and the file is a forced
  //     download — a deliberate block, left alone rather than worked around.)
  //   * Hang Ten Systems' June $32M seed entry was REMOVED this pass. The Sep
  //     16-17 note above already ruled the company out of coverage as Menlo
  //     Park for its $53M second seed, but the June entry (added when the
  //     first release datelined "PALO ALTO, Calif., June 24, 2026") was still
  //     in the list — the same company in and out at once. The newer primary
  //     sources win on a moved HQ (the Array Labs and Clipto calls above):
  //     the Sep 16 Business Wire release datelines "MENLO PARK, Calif." and
  //     hangten.ai/careers lists every open role in Menlo Park. AlleyWatch's
  //     9/21 weekly still files the $53M under Palo Alto; that is the
  //     aggregator tag alone. San Mateo County, out of coverage; neither
  //     round is entered. The logo file and manifest row went with it.
  // Near-misses recorded so the next cycle doesn't re-verify them:
  //   * AlleyWatch's 9/21 weekly is otherwise out of coverage (Arcee AI,
  //     Aron, AI Underwriting Company, BackOps AI, Eve Security, Expanse,
  //     Factory, Flam, Thatch, TypeSafe AI — San Francisco; Decimal AI — San
  //     Mateo; the rest out of state). Crunchbase's Sep 12-18 top ten is the
  //     same names (Temporal, Impulse Space, Ridgeline, Cornelis, Factory,
  //     Profound, Arcee, Nex, Mazama, Sling) and files Nex under San
  //     Francisco — resolved above.
  //   * FinSMEs' Sep 21 US list is otherwise out of coverage (Angle Health,
  //     Eubrics, Arcee AI — San Francisco; Rainmaker — El Segundo; Fluxnium —
  //     Los Angeles; Footprint — New York; Split Pay — Miami; Marel Power —
  //     Plymouth, Mich.; ImpriMed — Seoul). Its Sep 18 list is TigerByte (DC)
  //     and Embra AI (San Francisco). No Sep 19-20 posts.
  //   * VC News Daily's Sep 18 list has no Santa Clara County rounds (RegCell
  //     — Emeryville; Motive, Cognition AI — San Francisco; Fab2 — Austin;
  //     Suniva — Norcross; Luzern Risk — New York; Robigo — Cambridge; The
  //     Boring Company — Pflugerville). No Sep 19-21 posts.
  //   * techstartups' Sep 21 roundup is all international (Amber Electric,
  //     Paymob, Unit1 Studio, Spiro, BharatPe, Novadip, Sprive, Metris,
  //     Anacalypsis, Bekia). No Sep 19-20 roundups.
  // Note on the Sep 21-22 2026 sweep: no in-coverage round surfaced. Two
  // near-misses, both recorded so the next cycle doesn't re-verify them:
  //   * Euka AI ($5M seed led by Susa Ventures with Creator Ventures,
  //     announced Sep 17 2026 and picked up by FinSMEs on Sep 21; creator-
  //     commerce affiliate platform, the largest on TikTok Shop) is NOT here
  //     despite FinSMEs filing it under "San José, CA" and the company's own
  //     WebWire release datelining "San José, CA - Thursday, September 17,
  //     2026." The dateline is announcement issuance, not an HQ claim (the
  //     Groq rule), and the release's "About Euka AI" boilerplate names no
  //     city — so the tiebreaker has to be company-authored, and twice over it
  //     says San Francisco: euka.ai's own contact block gives "660 California
  //     St, San Francisco 94108," and Euka's LinkedIn company page lists
  //     Headquarters "San Francisco" and San Francisco as its one Primary
  //     location. Exactly the Euno case in reverse — there a Sunnyvale
  //     dateline lost to an SF boilerplate; here a San José dateline loses to
  //     an SF contact page. Out of coverage; do not add on the FinSMEs city
  //     tag or the dateline alone.
  //   * Corridor ($25M seed led by Bain Capital Ventures with BoxGroup and
  //     Definition Capital, Sep 21 2026; AI-native health-benefits brokerage
  //     for 1-100-employee businesses) is New York. techstartups' Sep 21
  //     roundup lists no city for it and TechCrunch's write-up names none
  //     either — the only geography in the piece is a founder's UC Berkeley
  //     degree, which is a school, not an HQ (the WindBorne founding-story
  //     rule). Crunchbase and fintech.global both place it in New York.
  //   * The rest of the window is out of coverage. FinSMEs' Sep 22 US list:
  //     Confido, Chamelio, millionways (New York); Teal Health, Atum (San
  //     Francisco); Primrose Bio (San Diego); Monetary Metals (Scottsdale);
  //     The Xtreme Group (Miami); Go.AI (Chicago); Vaulted Deep (Houston).
  //     Its Sep 21 list adds only AGV America (San Antonio). VC News Daily's
  //     Sep 21 list is Raindrop and Harvey (San Francisco), CorePower
  //     Magnetics (Pittsburgh), Rainmaker and Mach Industries (Los Angeles
  //     area), Fluxnium (Los Angeles); no Sep 22 posts. techstartups' Sep 22
  //     roundup is all out of coverage (HighLife - Paris; CellPoint - London;
  //     BCI-Sonics, ZhiYin Bio - China; Spott - Leuven; AI Hospitality Group -
  //     Dallas; Benford - Oslo; Definedge - Pune; OpenDebt - Sydney;
  //     TacnIQ.ai - Singapore). AlleyWatch's 9/21 daily is NYC-only and its
  //     9/22 post is Evvy (New York), already recorded above.
  //   * Crunchbase's Sep 19-25 top ten does not publish until Friday Sep 25 —
  //     check it next cycle against this window, the late-catch habit that
  //     surfaced Nex and Terragrit a week late.
  // Note on the Sep 22-23 2026 sweep: no in-coverage round surfaced. The two
  // closest calls, both out of coverage:
  //   * Snorkel AI ($350M Series C at a $3.5B valuation, Sep 22-23 2026) is
  //     Redwood City — San Mateo County, the Fireworks AI / Cognichip line.
  //   * Aqua Medical (undisclosed Series B, FinSMEs Sep 23) is Pleasanton —
  //     Alameda County, east of the footprint.
  //   * The rest of the window is out of coverage. FinSMEs' Sep 23 US list:
  //     Numeral (San Francisco); Soteris (FinSMEs says San Francisco, VC News
  //     Daily says Richmond, VA — out either way); Tempo Therapeutics (San
  //     Diego); Ekai (Cambridge, MA); Falcon Gases, Topdog (New York);
  //     EnergyCAP (State College, PA); Rising Tide (Chicago); Brahma AI (Los
  //     Angeles); Basecamp Research (London). No FinSMEs Sep 22 posts beyond
  //     those already recorded above. VC News Daily adds Ridgeline (Incline
  //     Village, NV), Arcee AI (San Francisco), Temporal (Bellevue), Ande
  //     (New York). techstartups' headline rounds are Tekever (Portugal),
  //     Cyera (New York), and Circle's Binance investment (New York).
  //   * Crunchbase's Sep 19-25 top ten still publishes Friday Sep 25 — check
  //     it against both the Sep 21-22 and Sep 22-23 windows.
  // Note on the Sep 23-24 2026 sweep: Ema and Mojave are the two in-coverage
  // rounds, added below. Both HQs are company-authored plus independent, not
  // dateline-only (the Groq rule): TechCrunch puts Ema's headquarters in
  // Mountain View (offices in Bengaluru, London, Vancouver), and Mojave's own
  // site lists its corporate office and lab at 623 N. Pastoria Ave, Sunnyvale.
  // Near-misses, recorded so the next cycle doesn't re-verify them:
  //   * Flatkey ($10M Series A, PR Newswire Sep 23-24 2026; one-API-key
  //     reseller of 100+ AI models and 1,000+ tools, launched July 2026) IS
  //     San José — its boilerplate says "Headquartered in San José" — but is
  //     held, not added. The $10M is one combined round co-announced with
  //     Realset AI (also San José), neither release names a lead or any
  //     investor, and the relationship between the two is unstated (Hunter Guo
  //     is named as founder in both releases). Missing > wrong: add only if a named investor or a
  //     per-company split surfaces.
  //   * Rejuvenation Technologies (FinSMEs Sep 24, undisclosed "investment")
  //     is Mountain View, but no primary release or amount surfaced — the
  //     most recent verifiable round is the $10.6M Khosla-led seed. Re-check
  //     if a release appears.
  //   * Pilgrim ($25M seed, FinSMEs Sep 24) is Redwood City — San Mateo
  //     County, the Fireworks AI / Cognichip / Snorkel line.
  //   * The rest of the window is out of coverage. FinSMEs Sep 23-24: Hubble
  //     Network (Seattle), UltraSight (Boston), Rightway (New York), Island
  //     (Dallas), American Supercritical (Denver), Silk (Needham, MA),
  //     Bird.com (New York / Amsterdam), Sol (San Francisco). VC News Daily
  //     adds Mazama Energy (Dallas), Numeral (San Francisco), Topdog (New
  //     York), Ridgeline (Incline Village) — and files Nex under San
  //     Francisco again, resolved above as San José. techstartups' Sep 23-24
  //     roundups are Tekever, Chamelio, DeepSeek, 50Skills, ByteAsk, Kasvu,
  //     Puxi, F13, Brahma AI, Noxtua, StandardX — none South Bay.
  //   * Crunchbase's Sep 19-25 top ten publishes Friday Sep 25 — check it
  //     against the Sep 21-24 windows.
  // Prime Minute's Sep 24 $15M pre-seed is verified, but the company release
  // supplies only a Palo Alto dateline, not a headquarters or local address.
  // Hold it out of this Santa Clara County list until the company confirms one.
  // https://www.prnewswire.com/news-releases/prime-minute-emerges-from-stealth-with-15-million-pre-seed-round-to-strengthen-infrastructure-resilience-against-natural-disasters-302888421.html
  // Note on the Sep 25-28 2026 sweep: SiMa.ai's $150M Series C is the one new
  // in-coverage round, added below (Overlord Labs, already carded, was
  // re-posted by FinSMEs on Sep 28). The Business Wire release's boilerplate
  // names no city, so the HQ comes from the company's own privacy policy,
  // which gives a San José, CA 95110 address — the same San José the April
  // Micron card already carries. It sits on its own id beside the April card,
  // the Ayar Labs / Lyte two-card precedent.
  //   * Crunchbase's Sep 19-25 top ten, flagged in the three notes above, is
  //     all out of coverage: Island (Dallas), Cyera, Precision Neuroscience,
  //     Rightway (New York), Snorkel AI (Crunchbase says San Francisco;
  //     Redwood City per the Sep 22-23 note — out either way), Enveda
  //     (Boulder), Hubble Network (Seattle), Rainmaker (El Segundo), Numeral
  //     and Micro1 (San Francisco).
  //   * Kairos Power ($100M strategic investment, FinSMEs Sep 28) is Alameda
  //     — Alameda County, out of the footprint.
  //   * The rest of the window is out of coverage. FinSMEs' US list for Sep
  //     25-28: Instinct, Mona, HiringCafe (San Francisco); AI Hospitality
  //     Group (Dallas); MeantToBe/Rivet, Snag (New York); Dash Dog Food,
  //     Everest Biolabs (Massachusetts); Axio BioPharma (Madison). VC News
  //     Daily's Sep 25 list adds Sela (San Francisco), Baselayer (New York),
  //     and Rising Tide (Chicago), plus rounds already recorded above.
  // Note on the Oct 12-13 2026 sweep: no new in-coverage round surfaced. VC
  // News Daily adds Vitalize (San Francisco) and Navra (Las Vegas/Reno). The
  // Postround week-of-Oct-4 Series A list tags Turba Labs "Mountain View";
  // its own privacy policy (1881 Page Mill Rd) keeps it Palo Alto as carded.
  // Note on the Oct 8-12 2026 sweep: no new in-coverage round surfaced.
  // VC News Daily's Oct 9 list is Torch Systems (Lafayette), Oxide Computer
  // (Emeryville), Sabi and Peppermint (San Francisco), Oratomic (Pasadena),
  // Gallatin AI (El Segundo), Fortastra (Los Angeles), Type One Energy
  // (Knoxville), Kapta Space (Seattle), Rebel Audio (Nashville), and Siena,
  // pubX, Outro, Wally, Rein Security, and Vocca (New York). Crunchbase's Oct 9
  // top ten has only Vinci (already carded) in coverage; Arena (ex-LMArena,
  // $200M Series B) is San Francisco. Loops' $3.5M seed (Oct 12) names no
  // city. FinSMEs returned 403 again.
  // Note on the Oct 7-8 2026 sweep: no in-coverage round surfaced. VC News
  // Daily's Oct 7 list is Agentiq Sports and Multiply Labs (San Francisco),
  // Parallel Systems (Los Angeles), Matchpoint Therapeutics (Watertown, MA),
  // TeddyHoldings.AI and Stuut (New York), and Guardrail Technologies (Park
  // City, UT). Mecka AI's $60M (Oct 7) is New York / Markham, Ontario.
  // Preference Model's $16M a16z seed names no city — re-check if a release
  // places it in the South Bay. FinSMEs returned 403 this run.
  // Note on the Oct 6-7 2026 sweep: no in-coverage round surfaced. VC News
  // Daily's Oct 6 list is General Medicine (San Francisco), Aventra Defense
  // Systems (Herndon, VA), and Sante (New York); a broader search only
  // resurfaced Clockwork.io, GMI Cloud, Menos AI, PaleBlueDot AI, and Armadin,
  // all already entered.
  // Note on the Nov 26-30 2026 sweep (Thanksgiving week): no in-coverage round
  // surfaced. Fundz's Nov 24-Dec 1 lists and VCA Online's deal news show
  // Avicena (already entered) as the only Santa Clara County HQ. Near-misses so
  // the next cycle doesn't re-verify them: Rival Security ($10M seed led by
  // CRV, Nov 30) lists offices in Boston, New York, and Tel Aviv; Sierra's
  // Series F is San Francisco; Archimedes Vascular's Nov 30 Series B datelines
  // Irvine; Bayesline (New York) and Velotric (Carson) are outside.
  // Discovery Loop confirmed the $1.2B close on Dec 2. Its August launch
  // named the investors without announcing an amount, so count one round.
  // Radical Ventures identifies Palo Alto as the company's in-person base.
  // https://radical.vc/articles/our-investment-in-discovery-loop/
  {
    id: "discovery-loop-seed",
    name: "Discovery Loop",
    city: "Palo Alto",
    category: "ai",
    round: "Seed",
    amount: "$1.2B",
    date: "2026-12-02",
    tagline:
      "Palo Alto’s Discovery Loop raised $1.2B to build AI tools that run and analyze research experiments. Radical Ventures and Khosla Ventures led the seed round. The company says it grew from four founders in August to 43 people by December.",
    color: "#4f46e5",
    url: "https://www.discoveryloop.com/blog/our-seed-round/",
  },
  // Note on the Dec 1-7 2026 sweep: RealSenseID and Vantis Vascular are the
  // in-coverage announced rounds. Crosswalk's Dec 2-3 lists also show Form D
  // filings with no announcement for EraDrive (Palo Alto, $19M of $19.7M),
  // MemVerge (Milpitas, $30.5M of $45M), and Noetive AI (Palo Alto, $41.3M),
  // and Cura Inc. (Campbell, $500K) on Dec 4; re-check if any announces.
  // Near-misses: Polarity Surgical ($10.5M seed) is Menlo Park, Upstage AI is
  // Burlingame, Ora, Outset, Legion Health, Augment, and Kernel are San
  // Francisco, and Hoid's Dec 7 $7.8M seed coverage names no city.
  // RealSenseID's Dec 2 Business Wire launch release, as reported by ID Tech,
  // gives "a head office in Cupertino, California" and about 27 employees.
  // The release names no other investor besides dormakaba and no CEO; Nadav
  // Orbach is executive chairman. "Up to" stays in the amount.
  // https://idtechwire.com/realsenseid-launches-as-independent-facial-authentication-company-with-up-to-19-million/
  {
    id: "realsenseid-spinout",
    name: "RealSenseID",
    city: "Cupertino",
    category: "security",
    round: "Strategic",
    amount: "Up to $19M",
    date: "2026-12-02",
    tagline:
      "Cupertino's RealSenseID spun out of depth-camera maker RealSense as an independent company with up to $19M led by Swiss access-control firm dormakaba, whose CTO David Fuller joins the board. Its face authentication runs on the device itself, pairing an active stereo depth sensor with a neural network, and its F500 platform adds tailgating detection and barcode reading for doors, kiosks, and border control. The company launches with about 27 employees.",
    color: "#4338ca",
    url: "https://www.businesswire.com/news/home/20261202332727/en/RealSenseID-Launches-as-Independent-Company-With-up-to-%2419-Million-in-Funding",
  },
  // Vantis Vascular's own release datelines "SAN JOSE, Calif." Dec 1 and says
  // the company "is based in San Jose, California." It names no investors.
  // CEO Jason Turner. Formerly CrossLiner.
  {
    id: "vantis-vascular-series-c",
    name: "Vantis Vascular",
    city: "San José",
    category: "medtech",
    round: "Series C",
    amount: "$20M",
    date: "2026-12-01",
    tagline:
      "San José's Vantis Vascular closed a $20M Series C to keep selling CrossFAST, a microcatheter delivery system that helps cardiologists reach hard-to-cross spots in coronary and peripheral arteries and place devices there. Since its January 2025 launch, CrossFAST has been used in more than 1,000 procedures and ordered by more than 60 U.S. hospitals, and the FDA cleared a larger 6F model in October. CEO Jason Turner says the money goes to commercialization and new products.",
    color: "#0369a1",
    url: "https://vantisvascular.com/vantis-vascular-closes-20-million-series-c-financing/",
  },
  // Note on the Nov 23-26 2026 sweep: Avicena is the one in-coverage round.
  // Marlowe disclosed $277M in total seed funding on Nov 23. GeekWire's
  // interview with the founders places it in Bellevue and Redwood City.
  // https://www.marlowe.ai/introducing-marlowe.html
  // Zipher, Corma, Reflect Orbital, Peak Energy's Series B extension, and
  // Myriota (Australia) carry no Santa Clara County HQ in their Nov 24 coverage.
  // Avicena's Nov 24 Business Wire release datelines "SUNNYVALE, Calif." and
  // says "over $100 million in Series C funding" led by InterVest. It gives no
  // cumulative total, so the card states none. Kevin Pope succeeds Marco
  // Chisari as CEO.
  // Avicena's own release confirms the Nov 24 dateline and cites its first
  // product as a goal for 2027.
  // https://www.businesswire.com/news/home/20261124576977/en/
  {
    id: "avicena-series-c",
    name: "Avicena",
    city: "Sunnyvale",
    category: "chip",
    round: "Series C",
    amount: "$100M+",
    date: "2026-11-24",
    tagline:
      "Sunnyvale's Avicena raised more than $100M in a Series C led by InterVest for LightBundle, its laser-free optical links that use tiny microLEDs to move data between AI processors, memory, and switches. Tiger Global, Cerberus Capital Management, SK hynix Ventures, Samsung Catalyst Fund, AMD Ventures, Prosperity7 Ventures, Diamond Edge Ventures, and Hitachi Ventures also invested. Kevin Pope is succeeding Marco Chisari as CEO and says the company aims to launch its first commercial product in 2027.",
    color: "#2563EB",
    url: "https://avicena.tech/avicena-raises-100-million-series-c-to-accelerate-commercialization-of-microled-optical-interconnects-for-ai-infrastructure/",
  },
  // Note on the Nov 11-22 2026 sweep: BrightAI is the one in-coverage round.
  // Near-misses recorded so the next cycle doesn't re-verify them: Postround's
  // week-of-Nov-15 Series A list and AlleyWatch's 11/23 weekly report carry
  // no other Santa Clara County company (SirenOpt is San Leandro, Galvanize
  // Therapeutics is Redwood City, Everful is Elk Grove; Genesis AI, Model ML,
  // Dreamteam, Humyn Labs, LanceDB, Knit Health, compute-desk.com, Unsiloed
  // AI, August AI, and Sequel.io are San Francisco or New York). Palo Alto
  // Networks' $4.5B purchase of Applied Compute (Nov 18) is an acquisition,
  // not a funding round.
  // BrightAI's Nov 18 Business Wire release datelines "PALO ALTO, Calif." and
  // describes a new 25,000-square-foot Palo Alto headquarters. The release
  // names no round letter, and the $750M valuation comes only from an
  // anonymous source in press coverage, so the card uses neither. Total raised
  // ($184M) is the company's own figure.
  // Release mirror: https://www.01net.it/brightai-announces-97-million-investment-to-scale-physical-ai-across-the-worlds-essential-services/
  {
    id: "brightai-2026",
    name: "BrightAI",
    city: "Palo Alto",
    category: "ai",
    round: "Venture Round",
    amount: "$97M",
    date: "2026-11-18",
    tagline:
      "Palo Alto's BrightAI raised $97M led by Smith Point Capital for Stateful, its platform of sensors, robots, drones and field software that watches essential infrastructure equipment for trouble so crews visit when something actually needs fixing. GE Vernova, already a customer, joined the round with Cobalt Capital, Marlinspike Partners and Zero Infinity Partners; Khosla Ventures, Inspired Capital and Upfront Ventures returned. Total funding is now $184M, and the company is opening offices in Europe and Asia alongside its new 25,000-square-foot Palo Alto headquarters.",
    color: "#0ea5e9",
    url: "https://www.bright.ai",
  },
  // PuppyGraph's Nov 10 blog names Particle Future as the lead. Its press
  // release names both firms as leads, so the card only names the investors.
  // The release datelines Santa Clara. The company's contact page lists
  // 1978 Garzoni Pl, Santa Clara. The company reports sevenfold annual
  // recurring revenue growth without giving a dollar figure.
  // https://www.puppygraph.com/blog/series-a
  // https://www.businesswire.com/news/home/20261110709159/en/
  {
    id: "puppygraph-series-a",
    name: "PuppyGraph",
    city: "Santa Clara",
    category: "software",
    round: "Series A",
    amount: "$10M",
    date: "2026-11-10",
    tagline:
      "Santa Clara's PuppyGraph raised a $10M Series A from Particle Future and returning investor defy.vc to build its graph query engine. The software lets AI agents explore a company's existing databases as one connected graph without copying the data. The round follows its 1.0 release and brings total funding to $15M; AMD and Palo Alto Networks are among the customers it names.",
    color: "#7c3aed",
    url: "https://www.puppygraph.com",
  },
  // geniosAI's Nov 9 release carries a "San José, California" dateline.
  // FactSet led the Series A, and the release gives only the combined
  // seed and Series A total. Zoom and General Catalyst also participated.
  // https://geniosai.co/press/
  {
    id: "geniosai-seed-series-a",
    name: "geniosAI",
    city: "San José",
    category: "fintech",
    round: "Seed + Series A",
    amount: "$19.1M",
    date: "2026-11-09",
    tagline:
      "San José's geniosAI came out of stealth with $19.1M across seed and Series A rounds for an AI analysis platform built for CFO offices and investment teams, where every insight traces back to its source data, calculations and assumptions. FactSet led the Series A and provides financial data for the platform. Zoom and General Catalyst also invested. Co-founder Prabhdeep Singh is CEO.",
    color: "#2563eb",
    url: "https://geniosai.com",
  },
  // &Truth's Oct 29 company release datelines Palo Alto and Singapore and
  // states "its U.S. headquarters in Palo Alto." FinSMEs covered it Nov 2;
  // use the release date. No investors are named, so the card names none.
  // https://andtruth.com/press/andtruth-emerges-from-stealth/
  // https://www.finsmes.com/2026/11/andtruth-raises-70m-in-seed-funding.html
  {
    id: "andtruth-seed",
    name: "&Truth",
    city: "Palo Alto",
    category: "software",
    round: "Seed",
    amount: "$70M",
    date: "2026-10-29",
    tagline:
      "Palo Alto's &Truth came out of stealth with a $70M seed to build a “universal verification machine” that mathematically proves code is safe and correct, with proofs anyone can check. It builds on the open-source Lean proof system and plans to open-source its foundational libraries. Stanford computer scientist Clark Barrett co-leads the public benefit corporation with Chris Hsu, alongside NUS researcher Ilya Sergey; it also keeps an international headquarters in Singapore.",
    color: "#4f46e5",
    url: "https://andtruth.com",
  },
  // The company release was issued Oct 22, not the Oct 23 coverage date.
  // Its Oct 26 corrected release explicitly names Santa Clara headquarters
  // and says Genesis AI is testing MaxGlove; it no longer claims joint
  // development. Preserve that distinction and avoid the varying dataset,
  // customer, and contractor counts.
  // https://www.businesswire.com/news/home/20261022672609/en/
  // The company's newsroom also dates its linked Forbes story Oct 22:
  // https://www.maxinsights.ai/newsroom.html
  {
    id: "maxinsights-seed",
    name: "Maxinsights",
    city: "Santa Clara",
    category: "robotics",
    round: "Seed",
    amount: "$30M",
    date: "2026-10-22",
    tagline:
      "Santa Clara's Maxinsights pays people to film everyday work like cooking and cleaning from a first-person view, then sells the footage as training data for robots and physical AI models. Peak XV led the $30M seed, with Tola Capital, South Park Commons, INCE Capital, and Alumni Ventures joining. Alongside the raise it introduced MaxLoop, which scores footage for quality as it arrives, and MaxGlove, its touch-and-force sensor glove being tested by Genesis AI.",
    color: "#7c3aed",
    url: "https://www.maxinsights.ai",
  },
  // Note: Reach Security (>$50M Series B led by Top Tier Capital Partners,
  // Oct 13 2026) is NOT here. Its contact page lists a Palo Alto office (445
  // Sherman Ave), but the Series B release datelines San Francisco and trade
  // coverage calls it San Francisco-based. Re-add only if a company-issued
  // source names Palo Alto as headquarters.
  // Note on the Oct 21-Nov 2 2026 sweep: Rhoda AI, Axiom Math AI, Armadin,
  // Vinci, Velaura AI, SiFly, MaxQ Medical, and River AI resurfaced and are
  // already carded. DeepSeek's reported round and Rime ($24M, San Francisco)
  // are out of coverage; Flai's $27M Series A names no city.
  // The Oct 20 company-issued release explicitly names Mountain View HQ.
  // Its $115M extension includes a $25M SVB term loan: only $90M is equity.
  // Keep the April $160M entry; the $275M headline is the combined Series D,
  // not another $275M of new equity. FAA certification is still in progress.
  // https://www.businesswire.com/news/home/20261020103258/en/
  // Same issuer release, accessible in full:
  // https://www.streetinsider.com/Business+Wire/Reliable+Robotics+Secures+%24115M+in+New+Capital/27207622.html
  {
    id: "reliable-robotics-series-d-extension",
    name: "Reliable Robotics",
    city: "Mountain View",
    category: "robotics",
    round: "Series D extension",
    amount: "$90M",
    date: "2026-10-20",
    tagline:
      "Mountain View's Reliable Robotics is developing systems that let existing aircraft taxi, take off, fly, and land automatically. Nimble Partners led its $90M equity extension, alongside a separate $25M loan from Silicon Valley Bank. The money will expand its aircraft fleet, production facilities, and engineering team. The company has more than 250 employees across its offices and is still pursuing FAA certification for commercial use on the Cessna 208B Grand Caravan.",
    color: "#2563eb",
    url: "https://reliable.co",
  },
  // Vinci's Oct 6 Series B was missed by the earlier Oct 6-7 sweep. The CEO's
  // announcement confirms $250M of new funding at a $1.5B valuation, separate
  // from the 2025 seed + Series A entry below. Its own hiring pages explicitly
  // identify Palo Alto HQ; the company-issued release names the co-leads.
  // https://www.getvinci.ai/blog/why-physics-needs-to-move-at-the-pace-of-design/
  // https://www.businesswire.com/news/home/20261006307372/en/
  // https://jobs.ashbyhq.com/vinci/9ec7701e-6eb4-4ab0-a74c-b78a9f3abea8/
  {
    id: "vinci-series-b",
    name: "Vinci",
    city: "Palo Alto",
    category: "eda",
    round: "Series B",
    amount: "$250M",
    date: "2026-10-06",
    tagline:
      "Palo Alto's Vinci helps hardware engineers simulate heat flow, cooling, and material warping in chip and circuit-board designs before manufacturing. Advent, Temasek, and Xora co-led its $250M Series B at a $1.5B valuation. The company plans to expand beyond semiconductors, develop its engineering software, and grow its team and computing capacity.",
    color: "#6d28d9",
    url: "https://www.getvinci.ai/blog/why-physics-needs-to-move-at-the-pace-of-design/",
  },
  // Turba Labs announced its funding on Oct 6 (06.10.2026 on its homepage).
  // Its own privacy policy gives 1881 Page Mill Road, Palo Alto; CB Insights
  // independently identifies that address as HQ. WSJ describes combined seed
  // and Series A funding; Cusp Capital confirms $52M as cumulative. The latest
  // round's amount is undisclosed: keep $52M out of the annual dollar sum.
  // https://www.turbalabs.com/insights/announcing-52m-funding
  // https://www.turbalabs.com/privacy
  // https://uk.linkedin.com/company/cuspcapital
  // https://www.wsj.com/pro/venture-capital/this-startup-wants-to-double-the-worlds-computewithout-building-a-single-data-center-f0bf8140
  {
    id: "turba-labs",
    name: "Turba Labs",
    city: "Palo Alto",
    category: "cloud",
    round: "Series A",
    amount: "Undisclosed",
    date: "2026-10-06",
    tagline:
      "Palo Alto's Turba Labs builds software that helps data-center operators get more useful AI work from the GPUs, memory, and networks they already have. It predicts how workloads will perform and adjusts how computing resources are assigned. Creandum and Cusp Capital led its latest financing, bringing total funding across seed and Series A rounds to $52M; the latest round's amount was not separately disclosed.",
    color: "#2563EB",
    url: "https://www.turbalabs.com/",
  },
  // Clockwork.io (Clockwork Systems Inc.) — Oct 5 PR Newswire release
  // datelines "PALO ALTO, Calif." No source names the round letter (SiliconANGLE,
  // Pulse 2, and the release itself just say "new funding"), so it's entered as
  // a Venture Round rather than guessing. $73M is the cumulative total, not this
  // round. The Oct 2-5 sweep turned up nothing else in coverage: VC News Daily's
  // lists for those days are otherwise SF, NY, or out of state, and GMI Cloud
  // and Menos AI are already entered below.
  // https://finance.yahoo.com/technology/ai/articles/clockwork-io-raises-31m-linkedin-130000766.html
  // https://siliconangle.com/2026/10/05/clockwork-io-bags-31m-in-funding-to-keep-ai-inference-and-training-workloads-running-like-clockwork/
  {
    id: "clockwork-io",
    name: "Clockwork.io",
    city: "Palo Alto",
    category: "cloud",
    round: "Venture Round",
    amount: "$31M",
    date: "2026-10-05",
    tagline:
      "Palo Alto's Clockwork.io makes software that keeps AI training and inference jobs running when GPUs or network links fail, instead of restarting and wasting compute. Premji Invest, Wing Venture Capital, and Seligman Ventures co-led its $31M round, with NEA and e& Capital returning. LinkedIn, Together AI, and WhiteFiber are customers. Total funding is now $73M.",
    color: "#2563eb",
    url: "https://clockwork.io",
  },
  // Satlyt's Oct 3 CEO post explicitly names Sunnyvale as its U.S. HQ and
  // Nairobi as its Africa HQ, resolving the site's generic "San Francisco"
  // footer. The date below is the original Oct 1 funding announcement:
  // https://spaceinafrica.com/2026/10/01/satlyt-raises-usd-8-million-seed-to-turn-satellites-into-virtual-ai-data-centers/
  {
    id: "satlyt",
    name: "Satlyt",
    city: "Sunnyvale",
    category: "ai",
    round: "Seed",
    amount: "$8M",
    date: "2026-10-01",
    tagline: "Satlyt, whose U.S. headquarters is in Sunnyvale, makes software that lets satellites process images and system data and run AI onboard. Non Sibi Ventures led its $8M seed round. The money will expand engineering and customer delivery teams and support more deployments on other operators' spacecraft. Its software already runs on individual satellites; sharing computing resources across multiple spacecraft is still a longer-term goal.",
    color: "#2563EB",
    url: "https://satlyt.ai/blog/satlyt-raises-8-million-seed-virtual-ai-data-centers",
  },
  // PaleBlueDot AI's Oct 1 release explicitly confirms Palo Alto HQ, beyond
  // the dateline. This $200M Series C is new equity after January's $150M
  // Series B, which stays below; July's $255M credit facility is not equity
  // and is not added to the funding total. Reuse the company's existing logo.
  // https://www.prnewswire.com/news-releases/palebluedot-ai-raises-200m-series-c-round-to-scale-super-intelligence-infrastructure-platform-302896601.html
  {
    id: "palebluedot-ai-series-c",
    name: "PaleBlueDot AI",
    city: "Palo Alto",
    category: "cloud",
    round: "Series C",
    amount: "$200M",
    date: "2026-10-01",
    tagline:
      "Palo Alto's PaleBlueDot AI provides GPU computing power through its own clusters, a marketplace, and services that run AI models on demand. ComputeCore led its $200M Series C at a $3.2B valuation, with B Capital participating. The company plans to expand computing capacity and invest in engineering and sales teams.",
    color: "#2563eb",
    url: "https://www.palebluedot.ai",
  },
  // Armadin's Oct 1 release carries a Palo Alto, Calif. dateline; its March
  // launch coverage (SecurityWeek) also calls it Palo Alto-based. $445M is the
  // cumulative total including March's $189.9M seed + Series A, not this round.
  // https://www.prnewswire.com/news-releases/armadin-raises-255-5-million-series-b-to-scale-effective-autonomous-security-302895278.html
  {
    id: "armadin",
    name: "Armadin",
    city: "Palo Alto",
    category: "security",
    round: "Series B",
    amount: "$255.5M",
    date: "2026-10-01",
    tagline:
      "Palo Alto's Armadin runs AI agents that attack a company's own systems the way real hackers would, chaining vulnerabilities from initial break-in through to cloud compromise so they can be fixed first. Led by Mandiant founder Kevin Mandia, it raised a $255.5M Series B co-led by Andreessen Horowitz and Accel at a valuation above $2.5B, seven months after launching. Total funding is now $445M.",
    color: "#4f46e5",
    url: "https://armadin.com",
  },
  // CScale's Sep 30 release confirms both the $145M Series C and Palo Alto HQ
  // in its boilerplate. The $188M figure is cumulative, not this round's size.
  // Its own contact page also lists the HQ at 3000 El Camino Real, Palo Alto.
  // https://www.cscale.ai/press/cscale-exits-stealth
  // https://www.cscale.ai/contact
  {
    id: "cscale",
    name: "CScale",
    city: "Palo Alto",
    category: "chip",
    round: "Series C",
    amount: "$145M",
    date: "2026-09-30",
    tagline:
      "Palo Alto's CScale is building optical links for large AI data centers, designed to keep processors working when a connection fails. It emerged from stealth with a $145M Series C co-led by Atreides Management, Valor Equity Partners, and Premji Invest, with NVIDIA and Intel Capital joining as strategic investors. The company has about 85 employees worldwide; the funding supports product development and commercialization.",
    color: "#2563EB",
    url: "https://www.cscale.ai/press/cscale-exits-stealth",
  },
  // GMI Cloud's own release confirms Mountain View HQ in its boilerplate,
  // beyond the dateline. Count the $223M Series B equity here; the separate
  // $445M credit facility makes the full financing package $668M.
  // The first Business Wire announcement was Sep 30; the Oct 1 APAC
  // PR Newswire release repeats the same financing, not a second round.
  // https://www.businesswire.com/news/home/20260930886227/en/
  // https://www.prnewswire.com/apac/news-releases/gmi-cloud-raises-over-660-million-to-accelerate-global-ai-infrastructure-expansion-302894628.html
  {
    id: "gmi-cloud",
    name: "GMI Cloud",
    city: "Mountain View",
    category: "cloud",
    round: "Series B",
    amount: "$223M",
    date: "2026-09-30",
    tagline:
      "Mountain View's GMI Cloud rents out GPU computing power and runs AI models for businesses and developers. ARCHIV led its $223M Series B, with NVIDIA participating. A separate $445M credit facility led by CTBC brings the financing package to $668M. The company plans to use the money to expand capacity in the U.S., Taiwan, and the rest of Asia-Pacific, grow its AI services, and support hiring.",
    color: "#2563EB",
    url: "https://www.gmicloud.ai/",
  },
  // Menos AI's own About page confirms San José HQ, beyond the release dateline:
  // https://www.menosai.com/about
  // Its company-issued release is dated Sep 28, not the Sep 29 aggregator posts.
  // $5.1M is the new Pre-A round; more than $10M is cumulative funding.
  // https://www.businesswire.com/news/home/20260925561283/en/
  // Accessible wire copy (Business Wire blocks automated access):
  // https://finance.yahoo.com/technology/ai/articles/menos-ai-surpasses-10-million-224100172.html
  {
    id: "menos-ai",
    name: "Menos AI",
    city: "San José",
    category: "fintech",
    round: "Pre-A",
    amount: "$5.1M",
    date: "2026-09-28",
    tagline:
      "San José's Menos AI helps asset managers and hedge funds organize their research, portfolio data, and investment reasoning for use by staff and AI agents. Copper Sky Capital led a $5.1M pre-A round, joined by Alpha Square Group, bringing total funding above $10M. The company has expanded beyond its Sonαr research agent into software for research, reporting, and operations.",
    color: "#2563EB",
    url: "https://www.menosai.com/",
  },
  {
    id: "sima-ai-series-c",
    name: "SiMa.ai",
    city: "San José",
    category: "chip",
    round: "Series C",
    amount: "$150M",
    date: "2026-09-28",
    tagline:
      "SiMa.ai makes the chips and software that let robots, drones, and cars run AI on the device itself, not in a data center. The San José company raised a $150M Series C at a $1.45B valuation, bringing its total funding to $500M. Fidelity and Amplify co-led the round. Alter Venture Partners, Dell Technologies Capital, Maverick Capital, +ND Capital, Point72, and StepStone Group also invested, and AllianceBernstein, Baron Capital, J.P. Morgan, and the State of Michigan joined as new investors. SiMa.ai's current chip is the Modalix MLSoC, and its customers and partners include Bosch, Emerson, Micron, Synopsys, and TRUMPF. The money will scale Palette Neat, its agentic software for building physical-AI applications, and fund next-generation silicon rated at 1,000 dense TOPS. That hardware is slated for the first half of 2028 and is aimed at drones, humanoid robots, and driver-assistance systems.",
    color: "#0d9488",
    url: "https://siliconangle.com/2026/09/28/physical-ai-custom-chip-producer-sima-ai-raises-150m-at-1-45b-valuation/",
  },
  // Overlord's Sep 25 release says "Headquartered in San José" in its own
  // boilerplate. The new round is a $4.35M seed extension; $10M is cumulative
  // funding and includes non-dilutive development money, not this round's size.
  {
    id: "overlord-labs",
    name: "Overlord Labs",
    city: "San José",
    category: "chip",
    round: "Seed extension",
    amount: "$4.35M",
    date: "2026-09-25",
    tagline:
      "The San José chip startup is building battery-management hardware for power-hungry wearables and smart glasses. Overlord says its first GENESIS chip is working and is moving into validation before customer sampling. Band of Angels led a $4.35M seed extension, joined by Foothill Ventures, Unlock Pacific Ventures, NuFund Venture Group, Sand Hill Angels, and Castle Fund. Overlord has raised $7.25M in seed equity plus non-dilutive development funding, $10M altogether. The new money will support chip validation, firmware and battery-algorithm work, and preparations for production.",
    color: "#2563EB",
    url: "https://www.prnewswire.com/news-releases/overlord-labs-closes-oversubscribed-seed-financing-bringing-total-funding-to-10-million-to-advance-battery-intelligence-for-edge-ai-devices-302890280.html",
  },
  // PicoJool's Sep 24 release says "headquartered in Palo Alto" in its own
  // boilerplate, beyond the Palo Alto dateline. The $27.5M is new Series A
  // money; $39.5M includes its earlier $12M seed.
  // https://www.businesswire.com/news/home/20260922057600/en/PicoJool-Raises-$27.5-Million-Series-A-to-Scale-Optical-Connectivity-for-AI-Infrastructure
  {
    id: "picojool",
    name: "PicoJool",
    city: "Palo Alto",
    category: "chip",
    round: "Series A",
    amount: "$27.5M",
    date: "2026-09-24",
    tagline:
      "Palo Alto's PicoJool makes laser chips and optical links for AI data centers. Its $27.5M Series A, led by Socratic Partners with Hudson River Trading participating, brings total funding to $39.5M. The company has started sampling its 200G laser chips and will expand its U.S. and Taiwan teams to bring them to market.",
    color: "#2563EB",
    url: "https://www.picojool.com/news/picojool-raises-27-5-million-series-a-to-scale-optical-connectivity-for-ai-infrastructure",
  },
  {
    id: "ema",
    name: "Ema",
    city: "Mountain View",
    category: "ai",
    round: "Series B",
    amount: "$77M",
    date: "2026-09-23",
    tagline:
      "Ema's pitch to big companies is that the next hire in HR, IT, or finance doesn't have to be a person — or a new SaaS seat. The Mountain View startup, founded in 2023 by CEO Surojit Chatterjee (formerly of Google and Coinbase) and Souvik Sen (formerly of Okta), sells what it calls AI Employees: systems that coordinate multiple AI agents across more than 250 business applications to run multi-step work end to end, like answering employee questions or working IT service tickets, priced by task completed rather than by seat. Wipro, Hitachi, ADP, and PwC are customers; Ema reports 50-fold revenue growth over two years, more than $150M in bookings, and roughly 180% net dollar retention. Creaegis led the $77M Series B, with Accel, S32, and Prosus all adding to their stakes, bringing total funding to $140M at more than four times the 2024 valuation. The money goes to scaling sales and to the platform; the company is nearing 200 people, with offices in Bengaluru, London, and Vancouver.",
    color: "#4F46E5",
    url: "https://www.ema.ai/",
  },
  {
    id: "mojave-energy-systems",
    name: "Mojave Energy Systems",
    city: "Sunnyvale",
    category: "hardware",
    round: "Series B",
    amount: "$19M",
    date: "2026-09-23",
    tagline:
      "Most air conditioners dry the air by overcooling it, then reheat it. Mojave Energy Systems, working out of a corporate office and lab on North Pastoria Avenue in Sunnyvale, flips that: its ArctiDry platform uses patented liquid desiccants to pull humidity out separately from cooling, so commercial buildings — grocery stores, hospitals, hotels, schools, industrial sites — control moisture and temperature independently. The company says customers see 30% to 60% lower energy use than standard HVAC, typically paying the system back in under 18 months; its ArctiDry Hydro unit plugs into a building's existing chilled-water plant and reaches supply-air dew points as low as 25°F. Fairtree Elevant Ventures led the $19M Series B, with new investors River Bay Investments, Cleo Capital, and MetaTrail and returning backers At One Ventures, Fifth Wall, Myriad Venture Partners, and Starshot Capital. CEO Phil Farese says the money goes to growing sales, expanding manufacturing, and new ArctiDry products.",
    color: "#0EA5E9",
    url: "https://mojavehvac.com/",
  },
  {
    id: "nex",
    name: "Nex",
    city: "San José",
    category: "hardware",
    round: "Series E",
    amount: "Undisclosed",
    date: "2026-09-17",
    tagline:
      "San José's Nex makes Nex Playground, a camera-controlled console for active family games. Its September financing package exceeds $150M across a Series E co-led by Baillie Gifford and BAI Capital and a JPMorgan credit facility. Nex has not disclosed the equity and debt split, so the Series E amount is undisclosed. The company reports more than a million consoles sold; the money supports international expansion, retail distribution, and new games.",
    color: "#7C3AED",
    url: "https://www.nexplayground.com/",
  },
  {
    id: "terragrit",
    name: "Terragrit",
    city: "Santa Clara",
    category: "software",
    round: "Strategic Investment",
    amount: "Undisclosed",
    date: "2026-09-17",
    tagline:
      "Before a utility reroutes a feeder, a factory moves a line, or a hospital reshuffles a wing, Terragrit wants the change run in software first. The Santa Clara company, founded by CEO Sam Nagar — whose previous startup, the San José edge-computing company Pixeom, sold its edge platform to Siemens in 2019 — builds what it calls a virtualization engine for physical operations: cross-functional teams assemble a working model of a facility or a grid network, propose a change, and watch the platform map the downstream effects on capacity, constraints, resilience, cost, and sequencing before anyone touches the real thing — spreadsheet-simple to use, the company says, without the specialized engineering tools that usually gate that work. National Grid Partners, the venture arm of the utility that serves more than 80 million people across the U.K. and the U.S., made a strategic investment of undisclosed size and brought Terragrit into its NextGrid Alliance, a network of innovation executives from more than 170 utilities. The money goes to AI research and software engineering hiring, the collaborative modules, and customers across energy, manufacturing, transportation, supply chain, and healthcare.",
    color: "#1E3A8A",
    url: "https://terragrit.com/",
  },
  {
    id: "gaia-dynamics",
    name: "Gaia Dynamics",
    city: "Palo Alto",
    category: "ai",
    round: "Seed",
    amount: "$7M",
    date: "2026-09-16",
    tagline:
      "Tariff schedules changed faster this year than most importers' spreadsheets could follow, and Gaia Dynamics sells the software that keeps up instead. The Palo Alto startup, founded in 2024 by CEO Emil Stefanutti in collaboration with Andrew Ng's AI Fund, runs product classification, tariff calculation, customs-entry audits, product-description enrichment, and regulatory tracking across 48 countries for importers, exporters, logistics providers, customs brokerages, consultants, and law firms — and says its AI is the first to pass three consecutive U.S. Customs Broker License Examinations. Annual recurring revenue grew eightfold over the past twelve months as the company added close to 800 accounts, including Fortune 500 importers and exporters and some of the largest logistics companies. Corazon Capital, the fund co-founded by OkCupid's Sam Yagan, led the oversubscribed $7M seed, with Lobby Capital joining and AI Fund and Zenda Capital returning; the money goes to hiring and to strategic trade-planning features due before the end of the year.",
    color: "#1D4ED8",
    url: "https://www.gaiadynamics.ai/",
  },
  {
    id: "ayar-labs-series-e-extension",
    name: "Ayar Labs",
    city: "San José",
    category: "chip",
    round: "Series E extension",
    amount: "$150M",
    date: "2026-09-10",
    tagline:
      "Six months after closing a $500M Series E at a $3.75B valuation, Ayar Labs has added $150M more to the same round — $650M of primary capital raised in 2026, and just over $1B since the San José company was founded in 2015. Ayar builds the TeraPHY optical engine and the SuperNova light source: co-packaged optics that move data between AI accelerators over light instead of copper, pitched at more than 100 Tbps of optical connectivity per accelerator and designed to scale to 1,024 accelerators and beyond. CEO Mark Wade's line is that copper interconnect is becoming the limiting factor for AI scale-up. Wiwynn, the Taiwanese server maker, came in as a strategic investor earlier in 2026 alongside Alchip, AMD, Intel, MediaTek, and NVIDIA. The extension pays for the move to high-volume manufacturing — product development, validation, and the surrounding manufacturing ecosystem — and for a new end-to-end silicon design center in Bengaluru led by VP of silicon engineering Sankara Venkateswaran, with Arun Balachandar as site lead. Wade has said volume-production qualification is the goal by the end of 2027, with the mass market in early 2028.",
    color: "#06B6D4",
    url: "https://ayarlabs.com/news/ayar-labs-expands-2026-funding-to-650-million/",
  },
  {
    id: "viabot",
    name: "Viabot",
    city: "Santa Clara",
    category: "robotics",
    round: "Series A",
    amount: "$24M",
    date: "2026-09-17",
    tagline:
      "The robot that sweeps the parking lot is also keeping an eye on it. Viabot, a Santa Clara company founded by CEO Gregg Ratanaphanyarat and CTO Dawei Ding that launched publicly in 2021, builds the Viabot One: a self-charging, self-emptying three-wheeled outdoor robot that sweeps and clears debris up to 10 inches across big-box retail lots, utility yards, and campuses, swaps its own tools, runs 12 to 24 hours on hot-swappable batteries, and uses its cameras, lidar, depth sensors, and DGPS to flag loitering and watch the property's assets while it works — what the company calls soft security. It is sold as robotics-as-a-service and now covers 25 million square feet of commercial property for Fortune 500 retailers, universities, developers, and property managers, trained on what Viabot says is 5 billion square feet of multimodal data. Walden International led the $24M Series A, with CDIB Capital Group and Stalwart Ventures joining and the original seed backers — Baseline Ventures, Era Ventures, Morado Ventures, and SOSV — returning, for $43M raised in total. The money goes to sales and engineering hiring and to the next product releases.",
    color: "#2563EB",
    url: "https://www.viabot.com/",
  },
  {
    id: "rune",
    name: "Rune",
    city: "Mountain View",
    category: "cloud",
    round: "Series A",
    amount: "$40M",
    date: "2026-09-16",
    tagline:
      "Solar plants routinely throw away power — curtailed when the grid can't take it, clipped when panels make more than the inverters can pass — and Rune's bet is that a GPU rack parked behind the inverter is the cheapest customer for it. The Mountain View company, founded by CEO William Layden, who previously ran a Cube Hydro division that used surplus hydro power for computing, and CTO Varun Palivela, a chip architect out of NUVIA, Qualcomm, Arm, and Marvell, came out with RELIC (Renewable Energy Linked Intelligent Compute): a modular data-center unit that bolts onto an existing solar site, runs natively on the plant's DC bus with no grid interconnect, no construction, and no water, and scales in 100-kilowatt blocks from an 8-GPU cluster to 1,024 GPUs and beyond. The company says a unit installs in about an hour and is live within six weeks of contract, cutting non-compute infrastructure cost by 85% against a conventional data center. Spark Capital led the $40M Series A, with Union Square Ventures, Lowercarbon Capital, Activate Capital, Committed Capital, Timeless Partners, and Logos Fund joining, for $53.5M raised in total. Rune reports more than 80 megawatts of contracted power and a pipeline past a gigawatt, with roughly a megawatt operating today across Texas and California — including a unit on a 200-megawatt Texas solar farm — and the money goes to more renewable-site deployments, inference customers, and a push into wind.",
    color: "#0369A1",
    url: "https://rune.energy/",
  },
  {
    id: "verifaix",
    name: "VerifAIX",
    city: "Cupertino",
    category: "eda",
    round: "Seed",
    amount: "$5M",
    date: "2026-09-16",
    tagline:
      "AI can now draft a chip design in an afternoon, but proving that design actually works is still the slowest, most expensive part of getting to silicon — and a bug that slips through means a re-spin. VerifAIX, a Cupertino startup founded in 2024 by CEO Madhulima Tewari, chief architect Kenneth Roe, and Avner Landver, is building a verification platform around what it calls a Formal Brain: a mathematically grounded model of the design that reads the specification, the RTL, and the existing test assets together, flags where they disagree, and then drives the verification plan, testbenches, assertions, formal analysis, simulation, and coverage closure from there. The pitch is that AI-generated verification needs an independent check that isn't itself a language model guessing. The $5M seed was co-led by Endiya Partners and Bluehill VC, and the company says the platform is already deployed at semiconductor companies on complex control logic and protocol work. The money goes to product development, customer deployments, and engineering hiring across the U.S., India, and Israel, with fabless chipmakers, IP vendors, AI-accelerator startups, and hyperscalers designing their own silicon as the target customers.",
    color: "#2563EB",
    url: "https://www.verifaix.com/",
  },
  {
    id: "delos-data",
    name: "Delos Data",
    city: "Palo Alto",
    category: "chip",
    round: "Venture Round",
    amount: "$100M+",
    date: "2026-09-15",
    tagline:
      "Delos Data's argument is that the next bottleneck in AI data centers isn't chips or power but the network between them: the most expensive idle asset in a data center, CEO Ed Doe says, is a GPU or accelerator waiting on the network. The Palo Alto company, founded by Doe and CTO Dan Daly with a team that has built data-center silicon and systems together for two decades, closed more than $100M from Matrix Partners, Playground Global, Socratic Partners, Capricorn's Technology Impact Fund, Matter Venture Partners, and IAG — with former Intel CEO Pat Gelsinger, now a Playground general partner, among the backers on record. The product is Nonstop AI: an interconnect chip and reference architecture built for inference rather than borrowed from HPC or training, with a Data Interface the company says cuts latency tenfold — down to a floor of roughly 100 nanoseconds, against the microseconds of a typical network card — and lets mixed GPUs, CPUs, accelerators, memory, and storage share one scale-up domain — a thousand-plus GPUs in practice, far more with topology changes. A Morpheus PCIe card is already out for customers to validate against real workloads, a Taiwanese OEM is building the servers, and broader availability is slated for the fourth quarter of 2026. The money grows the software and hardware engineering teams and funds the push to market.",
    color: "#0F766E",
    url: "https://www.delosdata.com/",
  },
  {
    id: "maven-robotics",
    name: "Maven Robotics",
    city: "Santa Clara",
    category: "robotics",
    round: "Series A",
    amount: "$100M",
    date: "2026-09-10",
    tagline:
      "Most warehouse robots do one job on one kind of box. Maven Robotics, which came out of stealth in Santa Clara with a $100M Series A, is betting on a general-purpose machine instead: a wheeled base with two vacuum-gripper arms that moves at up to 10 mph, lifts up to 30 kilograms, and is pointed first at mixed-case palletizing and tote handling — the messy, mixed-size work that has resisted fixed automation. The company was founded in 2024 by CEO Hamza Derbas, who has spent two decades commercializing autonomous systems, and CFO Khalid Derbas, with a team drawn from Apple, Tesla, Rivian, Cruise, Zoox, Ford, and Archer Aviation. As many as eight robots already run multi-shift days at a Fortune 250 consumer-goods company, at 99% or better uptime over 16-hour working days. RoboStrategy led the round, with LocalGlobe, Vine Ventures, and XTX Ventures joining, on top of $18M raised earlier. The money builds 250 third-generation robots and starts design on a fourth; Maven expects its fleets to pass 100,000 hours of autonomous operation by the end of 2026 and a million by the end of 2027, then push from logistics into material handling and assembly.",
    color: "#1E40AF",
    url: "https://www.mavenrobotics.ai/",
  },
  {
    id: "buildcheck",
    name: "Buildcheck",
    city: "Palo Alto",
    category: "software",
    round: "Series A",
    amount: "$12M",
    date: "2026-09-09",
    tagline:
      "Construction drawings get reviewed by tired humans against hundreds of pages of other drawings, and the mistakes that slip through become change orders, RFIs, and city comments once crews are already on site. Buildcheck, a Palo Alto startup founded out of Stanford by Alexander Michalatos, Andrei Molchynsky, and CTO Alex Gureiev, sells a spell-checker for those drawings: computer-vision models that read the plans and run hundreds of automated checks for errors, omissions, and coordination conflicts between disciplines. It has reviewed more than 150,000 drawings and left more than 115,000 review comments so far, and says customers see a 10-35x return on the subscription. Telescope Partners led the $12M Series A, with WND Ventures — the venture arm of DPR Construction, itself a customer — and existing backers Uncork Capital, Salt VC, and Xfund joining; the round comes nine months after a $5.9M seed and takes total funding to $18M. Customers have grown more than fourfold in a year to over 110 paying construction organizations, including DPR, EllisDon, and Power Construction, on data centers, hospitals, and multifamily projects. The capital funds four new modules — Custom Checks that turn a firm's own QA/QC manual into review agents, Diffs that show what changed between revisions, and Code Reviews and Value Engineering, both in beta in the US and Canada.",
    color: "#4338CA",
    url: "https://buildcheck.ai",
  },
  {
    id: "cylake-sep-2026",
    name: "Cylake",
    city: "Sunnyvale",
    category: "security",
    round: "Convertible",
    amount: "$245M",
    date: "2026-09-08",
    tagline:
      "Six months after leaving stealth with a $45M seed, the Sunnyvale security startup founded by Palo Alto Networks founder Nir Zuk, Wilson Xu, and SentinelOne's Ehud \"Udi\" Shamir has raised $245M more on a convertible note, taking its total to $290M before it has shipped a product. Lightspeed Venture Partners, Picture Capital, and Redpoint Ventures put in the money. The pitch is a bet against the direction the rest of the industry has taken: instead of routing a bank's or a hospital system's telemetry through a vendor's cloud, Cylake is building a complete, AI-native platform meant to run on-premises and in private environments, so institutions under strict data-sovereignty rules keep control of both the data and the infrastructure it moves through. Lightspeed's Ravi Mhatre frames it as a gap existing tools were never designed to close. A beta is due by the end of 2026, with general availability in 2027 — and the round is explicitly to fund product work and hiring until then.",
    color: "#282F4D",
    url: "https://cylake.com/resources/cylake-closes-245-million-funding-round/",
  },
  // Cylake's March seed stays as its own entry below: the $245M is new money on
  // top of it, not a restatement — the company's own release says the two
  // together are the $290M total. Same call as the ChipAgents A1/A2 and Etched
  // pairs above, not the Upscale AI case.
  {
    id: "tabapay",
    name: "TabaPay",
    city: "Palo Alto",
    category: "fintech",
    round: "Growth",
    amount: "$155M",
    date: "2026-09-02",
    tagline:
      "Almost every fintech that moves money for you rents the pipes from someone else, and TabaPay is one of the companies renting them out. The Palo Alto firm runs instant payouts and pay-ins across card and bank rails through a single API, and at that unglamorous layer it has become the fifth-largest card-not-present processor in the country by transaction count, touching about a third of American households and on track to move more than $100 billion this year. The $155M from FTV Capital, a mix of primary capital and a secondary sale, funds an unusual next step: rather than keep leasing access, TabaPay intends to buy Transact Bank, an OCC-chartered, FDIC-insured bank in Denver, rename it TabaBank, and put both companies under a new holding company. TabaBank would complement its partner-bank network and support major rails including RTP, FedNow, ACH, wire transfers, and card sponsorship. Co-founder and CEO Rodney Robinson says the point is to bring payments and banking under one roof; FTV partner Robert Anderson joined TabaPay's board. The acquisition is subject to customary regulatory approval and is expected to close in the fourth quarter. It is also the company's second run at buying its way into new infrastructure — TabaPay walked away from a $9.7M deal for Synapse's assets in 2024 when closing conditions went unmet.",
    color: "#0F766E",
    url: "https://ftvcapital.com/2026/tabapay-closes-155-million-strategic-growth-financing-led-by-ftv-capital-and-announces-planned-acquisition-of-transact-bank/",
  },
  // Lyte's own Sep 2 release supersedes older Mountain View labels: its current
  // boilerplate says the company is headquartered in Sunnyvale. The January
  // $107M financing below remains a separate round; together the two entries
  // match the company's stated $272M total raised since 2021.
  // Source: https://lyte.ai/news/series-c
  {
    // Suffixed id: the January seed below already holds the bare "lyte", and two
    // entries sharing one id is the collision the etched / etched-aug-2026 and
    // chipagents / chipagents-series-a2 pairs exist to avoid.
    id: "lyte-series-c",
    name: "Lyte",
    city: "Sunnyvale",
    category: "hardware",
    round: "Series C",
    amount: "$165M",
    date: "2026-09-02",
    tagline:
      "Robots need cameras, depth, and motion sensors to agree about what is happening at the same instant. Lyte builds that perception stack from its own silicon up: LyteVision fuses coherent 4D vision, high-resolution imaging, and inertial sensing on one synchronized timeline, so robots can track position and motion without reconstructing it later in software. Since emerging from stealth in January, the Sunnyvale company says it has entered production and is shipping to inspection, logistics, and manufacturing customers. Maverick Silicon led the $165M Series C at a $1.6B post-money valuation, with Fidelity, Atreides, Key1, and Ora Global among the investors; total funding is now $272M. The money scales production and hiring across silicon, software, optics, manufacturing, operations, and go-to-market.",
    color: "#8B5CF6",
    url: "https://lyte.ai/news/series-c",
  },
  {
    id: "visko",
    name: "Visko",
    city: "Sunnyvale",
    category: "ai",
    round: "Pre-Seed",
    amount: "$10M",
    date: "2026-09-01",
    tagline:
      "Every AI video generator you have heard of makes clips: send a prompt, wait, get a finished file back. Visko's argument is that the interesting version never stops running. Orbis, the Sunnyvale company's first model and now open to the public, streams a generated world at 4K and 24 frames per second and holds it together for hours — and you can change the prompt mid-stream and watch the world update while the video keeps playing. The hard part it claims to have solved is drift. Founder and CEO Qing (Will) Yin says the longer a generated world runs, the more it falls apart; Orbis answers that by modeling the world as continuous neural stochastic differential equations, with perception, memory, and physics sharing one latent space, instead of predicting one discrete frame after another. Yin holds a Stanford PhD in computational mathematics and mechanics and spent three years as an Apple researcher; the 16-person team comes out of Apple, Google DeepMind, Meta, Amazon, and Tesla, advised by Berkeley's Michael I. Jordan, Columbia's Steve WaiChing Sun, and NYU's Mengye Ren. Llama Ventures led the $10M pre-seed, and the company is pointing the model at robotics and physical simulation as much as at gaming, live commerce, education, and real-time creative work.",
    color: "#7c3aed",
    url: "https://www.visko.ai/",
  },
  {
    id: "guickly",
    name: "Guickly",
    city: "San José",
    category: "saas",
    round: "Seed",
    amount: "$4.2M",
    date: "2026-09-01",
    tagline:
      "Companies now spend about as much on AI as they do on cloud infrastructure, but cloud arrived with a decade of tooling for tracking who spent what and why, and AI did not. Guickly launched out of San José to sell that missing layer: a measurement system that maps every AI tool, user, and department automatically rather than by survey, surfaces the shadow AI nobody expensed, sets per-employee and per-tool budgets, and flags the waste — unused licenses, overpriced models, three tools doing one job. The pitch leans on a McKinsey finding the company cites, that only 39% of organizations can connect AI spending to a measurable business outcome. For security-conscious buyers, the differentiator is that prompts and source code stay on premises instead of being shipped to a vendor for analysis. Founder Prashant Jalan spent more than eight years as an applied AI lead at Google, where he helped build the Maps speed-limit feature and wrote a profiler for squeezing performance out of TPUs — the same instinct, turned on a company's AI bill instead of a chip. Engineering Capital led the $4.2M seed, with Converge VC, Neon Fund, and angel investors joining.",
    color: "#2563eb",
    url: "https://guickly.com",
  },
  {
    id: "sifly-series-a",
    name: "SiFly",
    city: "Santa Clara",
    category: "robotics",
    round: "Series A",
    amount: "$20M",
    date: "2026-08-26",
    tagline:
      "Brian Hinman has done this three times already — he co-founded PictureTel at 22, then Polycom, then 2Wire, each of which grew past $500M in annual revenue. His fourth company argues that the ceiling on enterprise drones isn’t intelligence, it’s stamina: most multirotors were designed for short flights close to the operator, so the useful work stops when the battery does. SiFly’s Q12 holds a Guinness World Record for the longest flight by an electric multirotor in its weight class — 3 hours, 11 minutes, 54 seconds on a single charge — and the aircraft is rated for 180 minutes aloft, 120 miles of range, and a 10-pound payload at up to 60 mph. Shield Capital led the $20M Series A with Qudit, BBK Capital, and Alumni Ventures joining; the money scales Q12 manufacturing and pushes DronePort, the company’s multi-drone ground infrastructure, toward field validation. The local piece worth watching: SiFly is negotiating a lease on a 15,000-square-foot Sunnyvale plant to build roughly 1,000 aircraft in 2027, with the first revenue-generating deliveries targeted for the first quarter. Hinman is unusually candid about the limits of building American — the Q12’s motors come from China because assembling them domestically would cost about three times as much, and NDAA compliance turns on cameras and radios rather than motors.",
    color: "#0369a1",
    url: "https://sifly.co",
  },
  {
    id: "agentrys",
    name: "Agentrys",
    city: "San José",
    category: "eda",
    round: "Seed + Pre-Seed",
    amount: "$24.5M",
    date: "2026-08-26",
    tagline:
      "Designing a chip is still mostly people running tools by hand, and the people who know how are the bottleneck. Agentrys sells the argument that the fix isn’t another vendor’s fixed agent but an agentic workforce each chipmaker builds and keeps: its Studio platform trains self-improving agents on a customer’s own designs, on the tools they already license, inside infrastructure they control, so the learning compounds in-house instead of in a vendor’s model. It has the demos to argue the ceiling is high — a multi-agent workflow that carried a 32-bit CPU from written spec to sign-off-clean GDS layout with no human in the loop, and better than 90% accuracy on NVIDIA’s public CVDP verification benchmark. Founder and CEO Mark Ren spent nearly three decades on EDA and AI research at IBM and NVIDIA, where he led ChipNeMo, the first industrial large language model for chip design; the founding team pulls from NVIDIA, Meta, AMD, Samsung, Google, and Siemens EDA. Etna Labs led an oversubscribed $19.1M seed on top of a $5.4M pre-seed led by MediaTek, the company’s first strategic backer, and the money goes to hiring, agent-native tooling, and customer work in verification and physical design. Several top fabless chipmakers, a global foundry, and a set of chip startups are already engaged; the company hires in San José, Austin, and Taiwan.",
    color: "#4f46e5",
    url: "https://agentrys.ai",
  },
  {
    id: "gatik-series-d",
    name: "Gatik",
    city: "Santa Clara",
    category: "robotics",
    round: "Series D",
    amount: "$200M",
    date: "2026-08-25",
    tagline:
      "Most self-driving companies chase the hardest version of the problem. Gatik picked the boring one on purpose: the short, repeated hauls between a retailer's distribution center and its stores, run over and over on the same roads until the route is effectively memorized. That focus has made it one of the few autonomous companies with a real book of business — more than $600M in contracted revenue, 85,000 fully driverless orders delivered at 99% on-time, and trucks running with nobody in the cab for Walmart, Kroger, Tyson Foods, Loblaw, and a PepsiCo deployment of 41 driverless trucks across Dallas, Phoenix, and Northwest Arkansas. The Qatar Investment Authority and Koch Disruptive Technologies co-led the $200M Series D, with Millennium Management, ARK Invest, and Intact Private Capital joining, taking the company to roughly $500M raised since it left stealth in 2019. Co-founder and CEO Gautam Narang plans to hire past the current 350-person team and grow the fleet from dozens of driverless trucks to thousands.",
    color: "#1d4ed8",
    url: "https://www.gatik.ai",
  },
  {
    id: "celera-semiconductor-series-b",
    name: "Celera Semiconductor",
    city: "Santa Clara",
    category: "eda",
    round: "Series B",
    amount: "$30M",
    date: "2026-08-25",
    tagline:
      "Digital chip design got automated decades ago; analog never did, and it is still largely drawn by hand by a shrinking population of specialists. Celera's answer is Nesto, a patented library of digital twins of analog functions that lets software do the work — the company says it can deliver full-custom or standard analog parts in a fraction of the time a traditional semiconductor company takes. Maverick Silicon, already Celera's largest investor, funded the entire $30M Series B on its own. The money accelerates the AI design-automation roadmap and customer projects, and expands the SiliconGate product-development and design-automation team in Portugal that Celera acquired, alongside new analog and AI design hires in California under CEO Patrick Brockett.",
    color: "#7c3aed",
    url: "https://www.celerasemi.com",
  },
  // Corvus calls this only "$20 million in new funding," not a new Series A
  // or an extension of its October 2024 $18M Series A. Keep the round label
  // generic rather than inventing a stage. Its own current company page says
  // it is based in Mountain View, and the announcement carries the same city.
  {
    id: "corvus-robotics-venture-2026",
    name: "Corvus Robotics",
    city: "Mountain View",
    category: "robotics",
    round: "Venture Round",
    amount: "$20M",
    date: "2026-08-25",
    tagline:
      "Most warehouses still reconcile inventory by hand. Corvus sends autonomous drones through active aisles instead, capturing inventory without markers, beacons, or human operators. The Mountain View company says more than 300 devices are deployed across 26 states, Canada, and Mexico, scanning over one million locations each month. Catalyst Investors led the $20M round, with S2G Investments, Spero Ventures, and F7 Ventures returning and Cibus Capital joining; it brings total funding to $38M. The announcement also moves co-founder and longtime technology chief Mohammed Kabir into the CEO role as Corvus expands its physical-AI platform across warehouse drones, cold-chain inventory, and a forklift-mounted copilot.",
    color: "#0f766e",
    url: "https://corvus.ai/pr-kabir-ceo",
  },
  {
    id: "light-links",
    name: "Light Links",
    city: "Campbell",
    category: "network",
    round: "Pre-Seed",
    amount: "$6M",
    date: "2026-08-24",
    tagline:
      "A two-year-old Campbell company is betting that the wireless problem in a factory isn't bandwidth, it's certainty. Radio has to share crowded spectrum, so a robot arm that needs a guaranteed answer in microseconds gets a probabilistic one instead. Light Links' Wi-OW sends data as diffused infrared laser light that bounces off walls and ceilings — so it still works when the direct path is blocked, emits no radio signal for anyone to jam or listen to, and clocks up to 25 Gbps symmetrical with microsecond-scale round trips. It plugs in as an Ethernet dongle built from mass-produced fiber components rather than exotic optics, and has already been validated inside a Fortune 50 enterprise. Founder and CEO Firouz Vafadari raised the $6M pre-seed from Outlander, with Anorak, Output Capital, Mana, and Crosscourt joining; the money goes to production and to deployments in industrial automation and defense.",
    color: "#0891b2",
    url: "https://www.lightlinks.co/",
  },
  // City note: AlleyWatch's 8/31 roundup files this under "Santa Clara," but the
  // company's own release datelines "SAN JOSE, Calif." and its contact page puts
  // HQ at 1321 Ridder Park Drive, San José. Primary sources win, as with the
  // Naive and Groq city corrections above — San José either way is in coverage,
  // so this is a precision fix rather than an include/exclude call.
  // Round note: the release says only "convertible note financing" and names no
  // series, so it is filed the way Imperative Care's March convertible was
  // rather than inventing a letter.
  {
    id: "shape-memory-medical-convertible",
    name: "Shape Memory Medical",
    city: "San José",
    category: "medtech",
    round: "Convertible",
    amount: "$10M",
    date: "2026-08-23",
    tagline:
      "Sealing off a blood vessel usually means packing it with metal coils that stay there for life. Shape Memory Medical builds the opposite: a low-density porous polymer that travels through a catheter squeezed down small, then self-expands when it meets blood, fills the irregular shape of the vessel, scaffolds an organized clot, and is eventually resorbed by the body. Because the material is radiolucent it does not blind the CT scans a patient gets for years afterward — a practical advantage metal cannot offer. The IMPEDE and IMPEDE-FX plugs are already cleared in the US, CE-marked, and approved in Japan, with more than 3,500 patients treated across 40-plus countries. The money is aimed squarely at the harder aortic work: IMPEDE-FX RapidFill, still investigational in the US, is the subject of AAA-SHAPE, a randomized multicenter pivotal trial that recently finished enrolling and now runs five years of follow-up testing whether actively managing the aneurysm sac beats standard endovascular repair alone. A second study, FLAGSHIP, is a first-in-human trial of a False Lumen Embolization System for aortic dissection. August Global Partners led the $10M convertible note and Taiwania Capital joined as the other new investor, with existing backers HBM Healthcare Investments, Earlybird Venture Capital, and WexMed II following on; CEO Ted Ruppel calls the completed enrollment an inflection point for the company.",
    color: "#0e7490",
    url: "https://www.shapemem.com",
  },
  {
    id: "muon-space-series-c",
    name: "Muon Space",
    city: "Mountain View",
    category: "hardware",
    round: "Series C",
    amount: "$250M",
    date: "2026-08-20",
    tagline:
      "Building a satellite constellation has historically been a bespoke, years-long project per customer. Muon Space calls its answer the Mission Foundry: it designs and builds the spacecraft, instruments, software, and operations as one integrated stack out of production facilities in Silicon Valley, and delivers in months. Eleven satellites are on orbit across six launches, seven of them in the first half of 2026 alone. The best-known is FireSat, the global wildfire-monitoring constellation built with Earth Fire Alliance and Google.org that TIME named one of its Best Inventions of 2025; the company is also flying Vindlér 2.0 for SNC. Eclipse led the heavily oversubscribed $250M Series C, with Google, Salesforce Ventures, Galvanize, Wellington Management, I Squared Capital, and Woven Capital joining and most existing backers returning — a raise that pushes total equity past $386M under CEO Jonny Dyer.",
    color: "#1e40af",
    url: "https://www.muonspace.com",
  },
  {
    id: "maxq-medical",
    name: "MaxQ Medical",
    city: "Sunnyvale",
    category: "medtech",
    round: "Series A",
    amount: "$31.5M",
    date: "2026-08-20",
    tagline:
      "Prostate treatments tend to force a tradeoff: the gentle ones don't do enough, and the effective ones cost the patient in swelling, bleeding, or sexual function. MaxQ is building a single transurethral procedure that both sees and treats — automated ultrasound imaging plus tissue-selective therapy, outpatient, with the urethra left intact. The science is local and long-running: co-founder and Chief Scientific Officer Pierre Khuri-Yakub is a Stanford professor emeritus of electrical engineering and the inventor of the capacitive micromachined ultrasonic transducer, and MaxQ is the first spinout from Sunnyvale's Orchard Ultrasound Innovation, founded to commercialize that semiconductor-ultrasound work. Atlantic Blue Ventures, S3 Ventures, and Olympus Innovation Ventures co-led the $31.5M Series A with Hillside Capital returning. CEO Amir Tehrani will spend it on the team and the clinical program, starting with BPH and extending toward prostate cancer focal therapy.",
    color: "#0d9488",
    url: "https://www.maxqmedical.com",
  },
  {
    id: "also-series-d",
    name: "Also",
    city: "Palo Alto",
    category: "hardware",
    round: "Series D",
    amount: "$150M",
    date: "2026-08-19",
    tagline:
      "Five months after a $200M Series C, the Rivian spinout raised another $150M — and the pitch has shifted from small electric vehicles to autonomy. The e-bike and the delivery quad were the wedge; what Prysm Capital led this round for is the driving software underneath, developed across several autonomous form factors at once rather than one flagship vehicle. Eclipse, Greenoaks, and MVP Ventures followed on, bringing Also to $455M raised in under two years. It began as a skunkworks project inside Rivian driven by CEO RJ Scaringe's interest in micromobility, and now counts Amazon and DoorDash as commercial partners — which is the part South Bay residents may notice first, on their own streets.",
    color: "#15803d",
    url: "https://ridealso.com",
  },
  {
    id: "network-bio",
    name: "Network Bio",
    city: "Palo Alto",
    category: "medtech",
    round: "Launch Financing",
    amount: "$50M",
    date: "2026-08-19",
    tagline:
      "Most biomedical AI trains on published literature or public genomic databases. Network Bio launched out of Palo Alto arguing the useful signal is in actual patient tissue, and built a research network with academic biobanks at Mass General Brigham, the University of Pennsylvania, and the University of Colorado Anschutz to get at it — patient-derived tissue, paired blood samples, and longitudinal clinical outcomes across more than 500,000 patients in oncology, immunology, and metabolic and cardiovascular disease. From that it trains disease-specific models rather than one general-purpose one, aimed at diagnostics, biomarker discovery, and drug development. It arrives with revenue already attached — a $30M-plus co-development and licensing deal with an unnamed Fortune 100 healthcare company — and a separate NVIDIA collaboration to build a foundation model trained on cell-free RNA. Section 32 led the $50M and managing partner Mike Pellini chairs the board, with Thiel Bio, Founders Fund, Breyer Capital, Blue Venture Fund, and JSL Health Capital joining. CEO Asad Ali Ahmad came from oncology-data company Tempus AI.",
    color: "#7e22ce",
    url: "https://www.network.bio",
  },
  {
    id: "palona-ai",
    name: "Palona AI",
    city: "Los Altos",
    category: "ai",
    round: "Series A",
    amount: "$20M",
    date: "2026-08-17",
    tagline:
      "A missed phone call at a busy restaurant is a lost order, and nobody on the line has time to answer it. Palona sells the layer that does: an ordering agent that takes the call and drops the order straight into the point-of-sale, a catering agent for the large-order inquiries that arrive as email and get lost, and an Operations Intelligence product that reads the existing security cameras for food-safety problems. The underlying claim is a multimodal Interaction Model for Physical AI — vision and object detection tracking how people, places, and processes interact over time — rather than a chatbot bolted onto a menu. Din Tai Fung, Mountain Mike's Pizza, Giordano's, Rooted Hospitality, and Cali BBQ are deployed; Cali BBQ credits it with a 20%-plus year-over-year jump in Father's Day revenue. Founder and CEO Maria Zhang was a Google VP of engineering, Tinder's CTO, and ran Meta's AI-for-products group, and co-founders include Tim Howes, co-inventor of LDAP. Ardenwood Ventures led the $20M Series A.",
    color: "#c026d3",
    url: "https://palona.ai",
  },
  {
    id: "etched-aug-2026",
    name: "Etched",
    city: "San José",
    category: "chip",
    round: "Venture Round",
    amount: "$700M",
    date: "2026-08-18",
    tagline:
      "Four weeks after closing a $300M Series C at $10.3B, Etched raised $700M more at $21B — and the thing that changed in between was a customer. Jane Street, the quantitative trading firm, tested Etched's first shipped cluster against its most demanding workloads, installed a rack in its own data center, and then led the round; Kleiner Perkins, Sequoia, Andreessen Horowitz, Tiger Global, Bain Capital Ventures, Blackstone, Neo, Stripes, Primary, and Positive Sum followed. Etched's bet since 2022 has been that transformers won, so the chip should only do transformers: the Sohu design drops everything a general-purpose GPU carries for other workloads, and the company added a dedicated prefill chip and a cluster-scale memory architecture alongside it. It manufactured its first homegrown silicon with TSMC in June against roughly $1B in booked orders, and runs production out of an 80,000-square-foot San José facility minutes from headquarters.",
    color: "#7c3aed",
    url: "https://etched.com",
  },
  {
    id: "velaura-ai",
    name: "Velaura AI",
    city: "Santa Clara",
    category: "chip",
    round: "Series A",
    amount: "$110M",
    date: "2026-08-18",
    tagline:
      "The constraint on AI data centers stopped being chips and became electricity, which is the opening Velaura is selling into. Its Titan Core digital chip IP and design platform claims a 2–4x improvement in performance per watt on the math AI accelerators actually run — no clock-speed sacrifice, and the underlying technology has shipped across more than 30 million ASICs. The same efficiency argument extends to physical AI, where robots and autonomous machines run on a battery instead of a substation. Co-founder and CEO Rajiv Khemani and co-founder Manu Gulati have built and sold chip companies before, and the team pulls from Apple, NVIDIA, Google, Qualcomm, and Marvell. Seligman Ventures led the $110M Series A at a valuation above $1B, with Capricorn Investment Group new and Mayfield, Maverick Silicon, MARA, Premji Invest, Samsung Catalyst Fund, and StepStone Group returning. The money goes to commercializing Titan Core and hiring engineering and customer-facing staff.",
    color: "#4338ca",
    url: "https://velaura.ai",
  },
  {
    id: "infinig",
    name: "InfiniG",
    city: "Los Gatos",
    category: "network",
    round: "Seed",
    amount: "$5.2M",
    date: "2026-08-18",
    tagline:
      "Cell service inside a big building is somebody's problem and traditionally nobody's budget — carriers won't fund a distributed antenna system for one office park, and the enterprise doesn't want to run a mobile network. InfiniG sells the middle path as a subscription: Mobile Coverage as a Service, built on shared CBRS spectrum and MOCN multi-operator technology so one cloud-managed neutral-host system carries every major U.S. carrier's traffic at once, with analytics on top and an upgrade path to 5G and private networks. Co-founder and CEO Joel Lindholm leads a team whose founders deployed multi-operator enterprise cellular at Meta. J2 Ventures and Stormbreaker Ventures co-led the $5.2M seed, which funds enterprise deployments, automated operator integration, and the analytics product.",
    color: "#0e7490",
    url: "https://infinig.io",
  },
  {
    id: "groq-series-a",
    name: "Groq",
    city: "San José",
    category: "cloud",
    round: "Series A",
    amount: "$350M",
    date: "2026-08-17",
    tagline:
      "Groq spent a decade building the LPU, an inference chip fast enough to make its token counts a benchmark, and then in December 2025 licensed that technology to NVIDIA in a non-exclusive deal reported at roughly $20B — an arrangement that also sent founder Jonathan Ross, president Sunny Madra, and much of the team to NVIDIA while Groq itself stayed independent. What it kept was the cloud: GroqCloud now runs inference out of 13 data centers across North America, Europe, the Middle East, and Asia-Pacific for more than six million developers, and the company says it is pushing total capacity from 54 megawatts past 200 in 2027. Disruptive, the Dallas firm whose CEO Alex Davis is also Groq's executive chairman, led the $350M at a $3.5B valuation — about half the $6.9B Groq carried in September 2025 — with NVIDIA expected to participate. It follows a $650M round in June, and Adam Winter, who joined in 2024 to run the international business, is CEO.",
    color: "#00D4AA",
    url: "https://groq.com",
  },
  {
    id: "river-ai",
    name: "River AI",
    city: "Palo Alto",
    category: "ai",
    round: "Venture Round",
    amount: "$1.1B",
    date: "2026-08-11",
    tagline:
      "Fine-tuning a frontier model on your own data usually means renting a GPU cluster and hiring someone who knows how to keep it fed — which is why most companies just call somebody else's API and accept the model they're given. River AI sells the other path: an API that runs LoRA fine-tuning and reinforcement learning against open-weight models, bills by the token, and deploys straight to production, with the company claiming full RL training runs finish in 15 to 20 minutes at two to four times lower cost than closed-source alternatives. The pitch is ownership — train it, tune it, keep it. CEO Igor Babuschkin co-founded xAI and worked on generative modeling and reinforcement learning at Google DeepMind and OpenAI before that, and the founding team pulls from xAI and Tesla. General Catalyst and AMP PBC led the $1.1B round, with strategic money from NVIDIA and AMD Ventures and participation from Y Combinator and Temasek. Roughly 20 people, headquartered in Palo Alto with a second office in Austin.",
    color: "#0369a1",
    url: "https://river.ai",
  },
  {
    id: "lumilens",
    name: "Lumilens",
    city: "San José",
    category: "chip",
    round: "Series C",
    amount: "$700M+",
    date: "2026-08-06",
    // Copper reach depends on signaling rate; it is not a universal 1.5m limit.
    // The company distinguishes shipping scale-out optics from scale-up R&D:
    // https://lumilens.com/news-insights/networks-are-now-the-ai-bottleneck
    tagline:
      "At the high signaling rates used in AI scale-up networks, copper links can constrain the size of GPU clusters. Lumilens builds optical interconnects that carry traffic as light: both the scale-up links that tie GPUs together inside one system and the scale-out fabric that stitches racks and clusters across a data center hall. It came out of stealth with more than $700M in a Series C at a $5.51B valuation, pushing total funding past $900M. The company says its scale-out transceivers are shipping into a hyperscaler's production data centers under a multi-billion-dollar agreement, while its scale-up optical engines remain in development. Atreides Management, Bain Capital Ventures, Meritech, Seligman Ventures, and Spark Capital co-led, with more than a dozen others joining including Qualcomm Ventures, J.P. Morgan Private Capital, Mayfield, Peak XV, Redpoint Ventures, and Thomvest. Founder and CEO Ankur Singla built and sold two infrastructure companies before this — Contrail to Juniper and Volterra to F5 — and staffed the team with Cisco, Meta, and Marvell veterans. The money goes into silicon, systems, software, process engineering, and high-volume manufacturing.",
    color: "#0e7490",
    url: "https://lumilens.com",
  },
  {
    id: "naive",
    name: "Naïve",
    city: "Palo Alto",
    category: "ai",
    round: "Series A",
    amount: "$28.5M",
    date: "2026-08-06",
    tagline:
      "A coding agent can build an app in an afternoon, but turning that app into an actual business still means incorporating, opening payment processing, getting a phone number and email domain, and standing up cloud infrastructure — weeks of paperwork an agent can't do on its own. Naïve puts all of it behind one API and a config file, so software can incorporate a company, take payments, and run its own infrastructure, with capability policies and audit logs bounding what any given agent is allowed to do. Nexus Venture Partners led the $28.5M Series A, with Y Combinator, Zetta Venture Partners, and Liquid 2 Ventures joining, plus angels Gokul Rajaram, Apollo co-founder Tim Zheng, former HubSpot COO JD Sherman, Amazon's Gert Lanckriet, DocuSign's Robert Chatwani, and Codecademy co-founder Zachary Sims. Founders Sean Dorje and Dennis Zax are 20-year-old Berkeley dropouts who have built together since they were 14 and sold an earlier machine-learning company, ezML, before going through Y Combinator. The money funds four research tracks: serverless runtimes, inference optimization, shared memory, and multi-agent orchestration.",
    color: "#7c3aed",
    // The company's funding announcement is accessible while its homepage returns HTTP 402.
    url: "https://www.webwire.com/ViewPressRel.asp?aId=358555",
  },
  {
    id: "volta",
    name: "Volta",
    city: "Palo Alto",
    category: "cloud",
    round: "Seed + Series A",
    amount: "$300M",
    date: "2026-08-04",
    tagline:
      "Long-term data center contracts go to whoever can sign for a decade of power and hardware, which leaves most AI startups renting GPUs at spot prices they can't plan around. Volta tries to close that gap by owning the whole chain — raising the institutional capital, buying the powered land, building the data centers, and running the compute and software on top — so a smaller customer can get committed capacity without being a hyperscaler. It came out of stealth on August 4 with $300M across a seed round and a Series A at a $2.4B valuation, co-led by Andreessen Horowitz and Altimeter with Azora and NVIDIA also named as leads, plus Michael Dell's family office and Matter Venture Partners. Alongside it: a $5B infrastructure financing program with Azora and a $10B, six-year contract with an AI lab, to be served from a 133 MW site in Norway built with Bitdeer. Ricard Boada and Sofia Gumuzio, who built Brookfield's AI infrastructure platform, founded the company in January 2026 and absorbed the team behind Genesis Cloud, a GPU cloud operator since 2018; it now runs about 100 people across Palo Alto, London, and New York.",
    color: "#1d4ed8",
    url: "https://volta.com",
  },
  {
    id: "buzz-solutions",
    name: "Buzz Solutions",
    city: "Palo Alto",
    category: "ai",
    round: "Series A",
    amount: "$20M",
    date: "2026-08-04",
    tagline:
      "Utilities fly drones over transmission lines and substations and come back with tens of thousands of photos that human inspectors then have to sort through. Buzz's PowerAI platform reads that imagery instead, flagging the cracked insulator or leaning pole before it becomes an outage or an ignition source, and tracking asset health across transmission, distribution, and solar. S3 Ventures led the oversubscribed $20M Series A, with GoPoint Ventures joining and existing backers HearstLab and Blackhorn Ventures following on. Kaitlyn Albertoli and Vikhyat Chaudhry founded the company in 2017; it now counts Dominion Energy, American Electric Power, and the New York Power Authority among its utility customers, and says it tripled its customer count and grew revenue 400% over the past year. The money goes to product work, a bigger go-to-market team, and deeper deployments with existing utilities.",
    color: "#2563eb",
    // buzzsolutions.co now redirects to buzzsolutions.com — caught by
    // audit-tech-urls 2026-08-12 as MOVED. Same company, canonical domain.
    url: "https://www.buzzsolutions.com",
  },
  {
    id: "antora-energy",
    name: "Antora Energy",
    city: "San José",
    category: "hardware",
    round: "Series C",
    amount: "$550M",
    date: "2026-07-30",
    tagline:
      "Batteries that store energy as heat instead of chemistry: Antora runs cheap off-peak or renewable electricity into blocks of solid carbon, holds them at up to 2,400°C for days, and gives the energy back as industrial heat or power — so a factory or data center can run around the clock on power it bought when it was cheapest. The $550M Series C was co-led by G2 Venture Partners and Eclipse, with Ribbit Capital, Salesforce Ventures, Activate Capital, John Doerr, the Westly Group, StepStone Group, and Liberty Mutual Strategic Ventures coming in new and Breakthrough Energy Ventures, Lowercarbon Capital, Decarbonization Partners, Impact Science Ventures, and Trust Ventures returning. Antora is expanding its San José plant — now a three-building campus staffed by welders, electricians, pipefitters, and machinists, and among the largest battery factories in the country — and adding a second US manufacturing hub.",
    color: "#1e3a8a",
    url: "https://www.antora.com/insights/series-c",
  },
  {
    id: "discern-security",
    name: "Discern Security",
    city: "Sunnyvale",
    category: "security",
    round: "Series A",
    amount: "$13M",
    date: "2026-07-30",
    tagline:
      "Security teams get buried in alerts they don't have the people to chase down. Discern connects each finding back to the control, system, and compliance rule behind it, ranks what actually matters to the business, and then drives the fix through security, IT, and compliance instead of stopping at a report. The round was announced alongside Agentic Loops, which automates that follow-through end to end. Cybersecurity investor Forgepoint Capital led, with First Rays Ventures, Growth Enjin Partners, Vela Ventures, and angel investors joining; founder and CEO Sai Venkataraman is spending it on engineering and a bigger library of automated fixes.",
    color: "#4f46e5",
    url: "https://www.discernsecurity.com",
  },
  {
    id: "simile-series-b",
    name: "Simile",
    city: "Palo Alto",
    category: "ai",
    round: "Series B",
    amount: "$200M+",
    date: "2026-07-30",
    tagline:
      "Five months after coming out of stealth with a $100M Series A, Simile raised more than $200M more at a $2B valuation. It builds foundation models that simulate how people actually behave, so a company can test a product change, a price, or a campaign against a synthetic population that acts like its real customers before booking a single focus group. Greenoaks led, with Definition joining as a new investor and Index Ventures, Bain Capital Ventures, Hanabi, A*, Factory, and CVS Health Ventures all returning. Co-founded by Stanford's Joon Sung Park with Michael Bernstein, Percy Liang, and Lainie Yallen; CVS Health, Wealthfront, Deloitte, and Gallup are named customers, and the company says Fortune 100 enterprises have run tens of millions of simulations through the platform. The money goes toward training the core behavior models, expanding simulation compute, and building out enterprise teams in healthcare, financial services, and media.",
    color: "#4f46e5",
    url: "https://www.simile.com",
  },
  {
    id: "eliyan-series-c",
    name: "Eliyan",
    city: "Santa Clara",
    category: "chip",
    round: "Series C",
    amount: "$145M",
    date: "2026-07-29",
    tagline:
      "Six months after a $50M strategic round, Eliyan added $145M more and crossed a $1B valuation — a unicorn less than five years after it was founded. Its NuLink and NuGear technologies get licensed to chipmakers as the high-speed plumbing that lets AI chips talk to each other and to memory across die, package, and rack boundaries without the usual bandwidth and power penalty. This round funds the move past electrical links into electro-optical ones, where light instead of copper carries data between AI accelerators. Seligman Ventures led, with optical-networking strategics Cisco Investments and Lumentum coming in new; Seligman's Umesh Padval joins the board. Total raised is now roughly $295M. Founded in 2021 by Ramin Farjadrad, Patrick Soheili, and Syrus Ziai.",
    color: "#0369a1",
    url: "https://eliyan.com",
  },
  // The February Series A1 closed at $50M, bringing total funding to $74M.
  // July's announcement confirms another $60M in Series A2 financing.
  // https://chipagents.ai/newsroom/chipagents-series-a1-74m
  // https://chipagents.ai/newsroom/chipagents-series-a2-134m
  {
    id: "chipagents-series-a2",
    name: "ChipAgents",
    city: "Santa Clara",
    category: "chip",
    round: "Series A2",
    amount: "$60M",
    date: "2026-07-29",
    tagline:
      "The Santa Clara startup raised $60M in July's Series A2. It raised $50M in February's Series A1, which brought total funding at the time to $74M. Its AI agents take a written chip spec and turn it into production-ready design code, the tests that prove the design works, and automated answers for why a test failed — work that normally eats months of engineer time. B Capital came in new alongside existing backers Bessemer Venture Partners, Micron, MediaTek, Ericsson, and ScOp. Founder and CEO William Wang says recurring revenue grew sixfold in the first half of 2026, with the platform now running at more than 120 semiconductor companies.",
    color: "#7c3aed",
    url: "https://chipagents.ai",
  },
  {
    id: "fish-audio",
    name: "Fish Audio",
    city: "Palo Alto",
    category: "ai",
    round: "Seed",
    amount: "$52M",
    date: "2026-07-28",
    tagline:
      "Text-to-speech that doesn't sound like a robot reading a script: Fish Audio's models handle 83+ languages with emotion control down to the individual word, and can clone a voice from a five-second clip in about fifteen seconds. It sells real-time speech, voice cloning, and voice agents to creators, developers, and enterprises, and keeps releasing open models alongside the paid API. The company hit $21M in annual recurring revenue and 8 million users in its first year — it started as chief scientist Shijia Liao's bedroom project, an open-source repo called Fish Speech that collected more than 31,000 GitHub stars before he left an NVIDIA video-research job for it; Rissa Cao is co-founder and CEO. Coreline Ventures and Capital Today co-led the $52M seed, with 359 Capital, Play Time, HF0, 645 Ventures, Parable, Carya Venture Partners, and Alphalist Partners joining. Next up: voice-native language models, speech-to-speech, an enterprise sales team, and deeper integrations with partners like LiveKit and Retell.",
    color: "#2563eb",
    url: "https://fish.audio",
  },
  {
    id: "glow",
    name: "Glow",
    city: "Palo Alto",
    category: "security",
    round: "Series A",
    amount: "$180M",
    date: "2026-07-22",
    tagline:
      "AI-powered endpoint security rebuilt for the agent era: autonomous agents continuously map the software on every device, score risk in real time, and enforce policy automatically — deciding what's allowed to run and removing what isn't, without waiting on manual review. Glow launched from stealth straight to unicorn status, the $180M Series A valuing it at $1.2B. Sequoia, Cyberstarts, Greenoaks, and Redpoint Ventures led, with Index Ventures, Lux Capital, Operator Collective, and others joining. Founded in 2025 by CEO Roi Tiger (former Meta VP of engineering), CTO Omer Singer (ex-Snowflake head of cybersecurity strategy), and VP R&D Ophir Arie (ex-Claroty); COO Emily Heath was previously CISO at United Airlines and DocuSign.",
    color: "#6366f1",
    url: "https://www.glow.io",
  },
  // Meshy's July announcement supplies the round and self-reported July metrics.
  // https://www.prnewswire.com/news-releases/meshy-raises-nearly-400-million-at-a-1-5-billion-valuation-the-largest-round-to-date-in-ai-3d-302828384.html
  {
    id: "meshy",
    name: "Meshy",
    city: "Sunnyvale",
    category: "ai",
    round: "Series B",
    amount: "~$400M",
    date: "2026-07-21",
    tagline:
      "Meshy described its July Series B as the largest round for a generative 3D company at the time. The company says its tools turn text or a single image into a usable 3D model in about a minute. The near-$400M Series B values it at $1.5B and was backed by IDG Capital, Matrix Partners China, and Monolith Management, with existing investors Granite Asia, Sequoia China, BAI Capital, and Source Code Capital oversubscribing their allocations. MIT PhD Ethan Hu founded Meshy in 2021. In July, Meshy reported more than 12 million registered users, over 100 million models created, and annual recurring revenue growing roughly 12x year over year.",
    color: "#8b5cf6",
    url: "https://www.meshy.ai",
  },
  {
    id: "tylsemi",
    name: "TYLsemi",
    city: "San José",
    category: "chip",
    round: "Early-Stage",
    amount: "$43M",
    date: "2026-07-14",
    tagline:
      "Came out of stealth with a full-stack chiplet platform for custom AI silicon — pre-built building blocks for connectivity (TYL.IO), power delivery (TYL.Power), and memory (TYL.Mem) paired with TYL.Forge, which carries a design from architecture through manufacturing. The pitch is roughly half the time and cost of building a custom AI chip from scratch. Founders Mohit Gupta (CEO) and Sunil Bhardwaj came from Alphawave, SiFive, Cadence, and Rambus; the oversubscribed round was led by Matter Venture Partners with Viola Ventures, GHOVC, and Egis Technology joining.",
    color: "#7c3aed",
    url: "https://www.tylsemi.ai/press-releases/tylsemi-raises-43-million-to-launch-first-full-stack-chipletplatform-for-custom-ai-silicon/",
  },
  {
    id: "spectro-cloud",
    name: "Spectro Cloud",
    city: "San José",
    category: "cloud",
    round: "Series D",
    amount: "$100M+",
    date: "2026-07-15",
    tagline:
      "AI infrastructure management software for enterprises, public-sector teams, neoclouds, and sovereign clouds: PaletteAI gives platform teams one operating model to build, govern, and run GPU clusters, AI factories, and distributed inference without locking into a single stack. The oversubscribed Series D was led by Growth Equity at Goldman Sachs Alternatives, with AMD Ventures, Ericsson, LG Technology Ventures, and Maximus joining; it brings total capital raised to $260M.",
    color: "#1d4ed8",
    url: "https://www.spectrocloud.com/news/spectro-cloud-raises-100-million-series-d-to-accelerate-production-ai-adoption",
  },
  {
    id: "sambanova-series-f",
    name: "SambaNova Systems",
    city: "Palo Alto",
    category: "chip",
    round: "Series F",
    amount: "$1B",
    date: "2026-07-08",
    tagline:
      "Full-stack AI inference built on its Reconfigurable Dataflow Unit (RDU) chip — a Nvidia challenger co-founded by Stanford professors and run by CEO Rodrigo Liang. This $1B first close of a Series F values SambaNova at $11B and was led by General Atlantic, with Seligman Ventures, T. Rowe Price, Capital Group, Battery Ventures, BlackRock-managed funds, Intel Capital, and the Qatar Investment Authority joining; a second close is expected within weeks. Announced alongside the round: JPMorganChase picked SambaNova as an inference-infrastructure partner, deploying its SN40 and SN50 systems for secure, on-prem AI.",
    color: "#7c3aed",
    url: "https://sambanova.ai",
  },
  {
    id: "bespoke-labs",
    name: "Bespoke Labs",
    city: "Mountain View",
    category: "ai",
    round: "Series A",
    amount: "$40M",
    date: "2026-07-06",
    tagline:
      "A research lab building the training grounds for reliable AI agents: it constructs simulated business environments — mock codebases, microservices, and communication logs — where long-horizon autonomous agents can safely learn, test, and improve before enterprises put them into production. Founded in 2024 by Mahesh Sathiamoorthy and Alex Dimakis. The $40M pairs a Wing VC–led Series A with a prior 8VC-led seed, with Mayfield, The House Fund, Google's Jeff Dean, and dbt Labs CEO Tristan Handy joining alongside angel investors from Anthropic, OpenAI, and Meta.",
    color: "#2563eb",
    url: "https://www.bespokelabs.ai",
  },
  {
    id: "oxmiq",
    name: "OXMIQ Labs",
    city: "Campbell",
    category: "chip",
    round: "Series A",
    amount: "$35M",
    date: "2026-07-01",
    tagline:
      "A licensable GPU and AI architecture instead of a chip: its OxCore core packs three compute engines — a CUDA-compatible GPU, a tensor unit, and an on-die orchestrator — into one block that semiconductor and AI-system makers can drop into custom silicon without running a full chip program. Founded by Raja Koduri, the veteran GPU architect who led graphics at Intel, AMD, and Apple. The Series A was co-led by Fundomo and Samsung Catalyst Fund, with MediaTek, Intel Capital, Pegatron Venture Capital, Darwin Ventures, Morgan Creek Digital, and others joining, bringing OXMIQ to $60M total. Tenstorrent CEO Jim Keller joined the board.",
    color: "#7c3aed",
    url: "https://oxmiq.ai",
  },
  {
    id: "queue",
    name: "Queue",
    city: "Palo Alto",
    category: "medtech",
    round: "Seed",
    amount: "$12.6M",
    date: "2026-06-30",
    tagline:
      "A fully autonomous robotic pharmacy: its machine fills and verifies prescriptions straight from sealed wholesale pill bottles — no on-site pharmacist required — to lower fulfillment costs and extend pharmacy access to retail, healthcare, and underserved settings. The system already handles the 250 most-prescribed U.S. medications. Emerging from stealth, the oversubscribed seed was led by AlleyCorp with House Capital, Ubiquity Ventures, Grep Ventures, and Banter Capital, following a $6M pre-seed led by Riot Ventures for $18.6M total. Founded by CEO Nick Desai (founder of home-care company Heal) and CTO Josh Liu (ex-Tesla, ex-Zipline).",
    color: "#0d9488",
    url: "https://queue.inc",
  },
  {
    id: "proception",
    name: "Proception",
    city: "Mountain View",
    category: "robotics",
    round: "Seed",
    amount: "$11M",
    date: "2026-06-29",
    tagline:
      "Dexterous robotic hands for humanoid and research robots: ProHand 1.0 is a 22-degree-of-freedom, tendon-driven hand with skin-like sensors, paired with ProGlove so researchers can collect real human manipulation data and transfer it into robot learning workflows. The seed was led by First Round Capital with Y Combinator and BoxGroup participating, and the first ProHand units started shipping to researchers and robotics companies the same week.",
    color: "#2563eb",
    url: "https://www.proception.ai",
  },
  {
    id: "straiker",
    name: "Straiker",
    city: "Mountain View",
    category: "security",
    round: "Series A",
    amount: "$64M",
    date: "2026-06-29",
    tagline:
      "Agentic-security platform for enterprise AI agents: it discovers where agents are running, adversarially tests them before deployment, and monitors runtime behavior for autonomous threats. The Series A was led by Marathon Management Partners, Citi Ventures, Illuminate Financial, and Workday Ventures, with continued support from Bain Capital Ventures and Lightspeed; Gokul Rajaram joined the board. Straiker launched in 2025 and says run-rate revenue has grown more than 15x in less than a year.",
    color: "#4f46e5",
    url: "https://straiker.ai",
  },
  {
    id: "quantifind",
    name: "Quantifind",
    city: "Palo Alto",
    category: "security",
    round: "Growth",
    amount: "$200M",
    date: "2026-06-26",
    tagline:
      "AI-native risk intelligence for financial-crime, compliance, and national-security teams: its Graphyte platform unifies internal, third-party, and open-source data to help banks and government agencies screen sanctions/KYC, investigate illicit finance, and surface relationship risk with entity resolution and graph intelligence. The growth investment was led by Summit Partners, with existing investors Citi Ventures, S&P Global, Deloitte, and Stephens Group participating.",
    color: "#334155",
    url: "https://www.quantifind.com",
  },
  {
    id: "netris",
    name: "Netris",
    city: "Santa Clara",
    category: "network",
    round: "Series A",
    amount: "$15M",
    date: "2026-06-25",
    tagline:
      "Network automation and hard multi-tenancy for AI cloud operators: its NAAM platform configures the Ethernet, InfiniBand, NVLink, BlueField, virtual, and edge networking layers behind GPU clusters so neoclouds and AI factories can launch tenants without hand-building every fabric. The Series A was led by Andreessen Horowitz, with partner Guido Appenzeller joining the board, after 800% ARR growth and 35+ live AI-cluster deployments in 12 months.",
    color: "#0ea5e9",
    url: "https://www.netris.io",
  },
  {
    id: "scaled-cognition",
    name: "Scaled Cognition",
    city: "Mountain View",
    category: "ai",
    round: "Series A",
    amount: "$100M",
    date: "2026-06-25",
    tagline:
      "Vertical AI lab building APT-1 (Agentic Pretrained Transformer), a frontier model designed from the ground up for enterprise customer experience: it aims to eliminate hallucinations and enforce company policies architecturally so support agents give deterministic, verifiable answers in production CX workflows. Founded by CEO Dan Roth (former Microsoft VP of Conversational AI), CTO Dan Klein (UC Berkeley AI/NLP professor), and CFO Damon Pender — the trio behind Semantic Machines, the conversational-AI pioneer Microsoft acquired in 2018. The Series A was led by Khosla Ventures, with participation from Genesys.",
    color: "#4338ca",
    url: "https://www.scaledcognition.com",
  },
  {
    id: "upscale-ai",
    name: "Upscale AI",
    city: "Santa Clara",
    category: "network",
    round: "Series A-1",
    amount: "$190M",
    date: "2026-06-22",
    tagline:
      "Building an open-standard networking fabric for AI data centers — a full-stack silicon, systems, and software platform that lets chips from different vendors work together at full speed, linking accelerators, memory, and storage into one high-performance cluster. Founded by CEO Barun Kar (a founding Palo Alto Networks team member who ran Juniper's Ethernet portfolio) and Executive Chairman Rajiv Khemani (founder of Innovium, acquired by Marvell for $1.1B). The Series A-1 extension was led by Premji Invest with new backers NVIDIA, Salesforce Ventures, Temasek, and Seligman Ventures, taking total funding to $500M at a $2B valuation.",
    color: "#1e40af",
    url: "https://upscale.com",
  },
  {
    id: "exaforce",
    name: "Exaforce",
    city: "San José",
    category: "security",
    round: "Series B",
    amount: "$125M",
    date: "2026-05-12",
    tagline:
      "AI-driven security operations: its \"Exabots\" automate the SOC grunt work — triaging alerts and investigating threats in real time — to cut manual analyst toil by up to 90%, with a natural-language \"vibe hunting\" mode for chasing down suspicious activity. Founded by Ankur Singla (who previously built Volterra, acquired by F5) and Jakub Pavlik; the Series B drew HarbourVest, Peak XV, Mayfield, Khosla Ventures, and Seligman Ventures, taking total funding to $200M.",
    color: "#2563eb",
    url: "https://www.exaforce.com",
  },
  {
    id: "architect-labs",
    name: "Architect Labs",
    city: "Palo Alto",
    category: "eda",
    round: "Seed",
    amount: "$24M",
    date: "2026-06-18",
    tagline:
      "AI-driven platform that turns a demanding workload into a production-ready chip design — letting a company build custom silicon without standing up a large semiconductor team. Founders Ebrahim Hussain (ex-Apple and Tesla custom silicon) and Aaditya Subedi (Harvard AI code-verification research) met at Stanford; the seed was led by Kindred Ventures with TQ Ventures, Race Capital, and Together Fund, and angels including OpenAI's Srinivas Narayanan, Perplexity's Aravind Srinivas, and Stanford's Kunle Olukotun.",
    color: "#4338ca",
    url: "https://architectlabs.com",
  },
  {
    id: "odyssey",
    name: "Odyssey",
    city: "Palo Alto",
    category: "ai",
    round: "Series B",
    amount: "$310M",
    date: "2026-06-17",
    tagline:
      "General world models for simulating physical environments: Odyssey is training causal, multimodal systems that can predict and interact with the world over long horizons, with applications across robotics, science, gaming, healthcare, and defense. The $310M Series B valued the Palo Alto lab at $1.45B and was led by Natural Capital, with Amazon, AMD Ventures, GV, EQT, IQT, and others joining. AWS becomes Odyssey's preferred cloud provider, with the team optimizing world-model workloads on Trainium chips alongside Amazon's Annapurna Labs.",
    color: "#2563eb",
    url: "https://odyssey.systems/our-series-b",
  },
  {
    id: "xcena",
    name: "XCENA",
    city: "Santa Clara",
    category: "chip",
    round: "Series B",
    amount: "$135M",
    date: "2026-05-29",
    tagline:
      "Memory-centric computing for AI infrastructure — its MX1 computational memory keeps data next to compute to clear the memory bottlenecks that throttle large AI workloads. Led by CEO Jin Kim, the Series B was co-led by Atinum Investment and IMM Investment, bringing total funding to $185M at a $570M valuation.",
    color: "#1d4ed8",
    url: "https://xcena.com",
  },
  {
    id: "coram-ai",
    name: "Coram AI",
    city: "Sunnyvale",
    category: "security",
    round: "Series B",
    amount: "$35M",
    date: "2026-06-10",
    tagline:
      "AI-native physical security that turns a building's existing cameras and access-control gear into autonomous investigators — surfacing incidents and answering \"what happened\" without a rip-and-replace. Founded by ex-Lyft and Zoox self-driving leaders Ashesh Jain and Peter Ondruska, it now runs at 1,500+ sites across the U.S. and Canada; the Series B was co-led by Ansa Capital and Battery Ventures, taking total funding to $66M.",
    color: "#2563eb",
    url: "https://www.coram.ai",
  },
  {
    id: "maneva",
    name: "Maneva",
    city: "Palo Alto",
    category: "ai",
    round: "Series A",
    amount: "$27M",
    date: "2026-06-10",
    tagline:
      "Physical-AI platform that turns the cameras already mounted on a factory floor into real-time operational intelligence — its VITA agent makes accept/reject/reroute quality calls up to 30 times a second while a second agent watches safety and line productivity, both on NVIDIA edge devices. Founded by Rae Jeong and Kelvin Chan; the Series A was led by U.S. Venture Partners, taking total funding to $38.4M.",
    color: "#7c3aed",
    url: "https://www.maneva.ai",
  },
  {
    id: "nace-ai",
    name: "Nace.AI",
    city: "Palo Alto",
    category: "ai",
    round: "Seed",
    amount: "$21.5M",
    date: "2026-05-05",
    tagline:
      "Applied-AI company building a \"Metamodel\" that turns a company's policies and procedures into purpose-built small language models — starting with finance, audit, and compliance, where 100+ specialized agents run the workflow and human experts sign off on the final call. Founded by CEO Dos Baha (ex-Goat.AI) with ex-Google/Apple engineer Sudha Valluru and ex-Meta engineer Zhanibek Datbayev; the seed was led by Walden Catalyst with General Catalyst joining.",
    color: "#6d28d9",
    url: "https://nace.ai",
  },
  {
    id: "pomo",
    name: "Pomo",
    city: "Palo Alto",
    category: "ai",
    round: "Seed",
    amount: "$4.5M",
    date: "2026-04-08",
    tagline:
      "An agentic marketing-intelligence platform for mid-market teams: it pulls together fragmented marketing signals and tells you what matters, why, and what to do next — turning noise into a prioritized list of decisions. Founded by ex–Google DeepMind and Databricks engineers, the seed was led by Kindred Ventures with Databricks Ventures, SV Angel, 645 Ventures, Seven Stars, and Timeless Partners joining.",
    color: "#4f46e5",
    url: "https://usepomo.ai",
  },
  {
    id: "expert-intelligence",
    name: "Expert Intelligence",
    city: "Santa Clara",
    category: "medtech",
    round: "Seed",
    amount: "$5.8M",
    date: "2026-02-04",
    tagline:
      "AI that automates expert decision-making inside regulated labs — pharma, drug manufacturing, food and environmental testing. Its Limited Sample Model learns how analysts judge results from a handful of examples, built for tightly controlled settings where training data is scarce. Founded by Lalin Theverapperuma (ex-Apple, Meta, Intel, Bosch); the seed was led by Sierra Ventures with TSVC and Acorn Pacific Ventures.",
    color: "#2563eb",
    url: "https://www.expertintelligence.ai",
  },
  {
    id: "terra-ai",
    name: "Terra AI",
    city: "Palo Alto",
    category: "ai",
    round: "Series A",
    amount: "$20M",
    date: "2026-06-03",
    tagline:
      "AI platform that fuses geophysics, geochemistry, and drilling data into probabilistic 3D models of the subsurface — driving faster, lower-cost mineral and energy exploration across mining, enhanced geothermal, and carbon storage. Khosla Ventures led the Series A with strategic backing from BHP Ventures, building on a $3.4M seed and aimed at putting modern exploration tools in the hands of smaller junior miners.",
    color: "#4338ca",
    url: "https://www.terraai.com",
  },
  {
    id: "radixark",
    name: "RadixArk",
    city: "Palo Alto",
    category: "ai",
    round: "Seed",
    amount: "$100M",
    date: "2026-05-05",
    tagline: "The team behind SGLang — the open-source inference engine that already serves trillions of tokens a day for Google, Microsoft, and xAI — building an end-to-end platform for training, fine-tuning, and running frontier AI models. Founders Ying Sheng and Banghua Zhu launched out of stealth at a $400M valuation, with Accel and Spark Capital leading and NVIDIA, AMD, and MediaTek joining.",
    color: "#6366f1",
    url: "https://www.radixark.com",
  },
  {
    id: "reliable-robotics",
    name: "Reliable Robotics",
    city: "Mountain View",
    category: "robotics",
    round: "Venture Round",
    amount: "$160M",
    date: "2026-04-21",
    tagline: "Autonomous flight systems that retrofit existing aircraft — starting with the Cessna 208 Caravan — for remotely operated, uncrewed cargo and defense missions. The round was led by Nimble Partners with RTX Ventures, bringing total funding to $300M at a valuation near $1B as the company builds its FAA certification case.",
    color: "#2563eb",
    url: "https://reliable.co",
  },
  {
    id: "canyon-code",
    name: "Canyon Code",
    city: "Sunnyvale",
    category: "saas",
    round: "Pre-Seed",
    amount: "$5M",
    date: "2026-05-26",
    tagline: "A workflow-intelligence layer that gives enterprises granular controls to optimize, manage, and govern fleets of AI agents at scale. Launched out of stealth with a Cota Capital–led pre-seed.",
    color: "#4f46e5",
    url: "https://canyoncode.ai",
  },
  {
    id: "vortex-imaging",
    name: "Vortex Imaging",
    city: "Sunnyvale",
    category: "medtech",
    round: "Venture Round",
    amount: "$12M",
    date: "2026-05-18",
    tagline: "Computational ultrasound that reconstructs high-quality 3D volumetric scans at the point of care using GPU-accelerated cloud processing. Raised $12M and expanded its board to push the technology toward clinical diagnostics.",
    color: "#0891b2",
    url: "https://www.vortex-imaging.com",
  },
  {
    id: "nexthop-ai",
    name: "Nexthop AI",
    city: "Santa Clara",
    category: "network",
    round: "Series B",
    amount: "$500M",
    date: "2026-03-10",
    tagline: "High-performance networking infrastructure for AI data centers and hyperscalers. Oversubscribed Series B catapulted valuation to $4.2 billion.",
    color: "#0369a1",
    url: "https://nexthop.ai",
  },
  {
    id: "frore-systems",
    name: "Frore Systems",
    city: "San José",
    category: "chip",
    round: "Series D",
    amount: "$143M",
    date: "2026-03-16",
    tagline: "Solid-state active cooling chips (AirJet, LiquidJet) that keep AI hardware at full performance without traditional fans. Crossed the $1.64 billion unicorn threshold — thermal infrastructure is now foundational AI infrastructure.",
    color: "#15803d",
    url: "https://froresystems.com",
  },
  {
    id: "roboforce",
    name: "RoboForce",
    city: "Milpitas",
    category: "robotics",
    round: "Series A",
    amount: "$52M",
    date: "2026-03-16",
    tagline: "General-purpose physical AI robots for industrial labor — warehouses and manufacturing. Bringing $67M total raised to scale autonomous robots for tasks that can't be offshored.",
    color: "#7c3aed",
    url: "https://roboforce.ai",
  },
  {
    id: "raven-io",
    name: "RAVEN.IO",
    city: "Palo Alto",
    category: "security",
    round: "Seed",
    amount: "$20M",
    date: "2026-03-18",
    tagline: "Runtime application security that blocks cyberattacks by analyzing how code actually behaves inside running apps — not waiting for a CVE patch. Already deployed in production at insurance and financial services customers.",
    color: "#dc2626",
    url: "https://raven.io",
  },
  {
    id: "deccan-ai",
    name: "Deccan AI",
    city: "Mountain View",
    category: "software",
    round: "Series A",
    amount: "$25M",
    date: "2026-03-27",
    tagline: "AI post-training data and evaluation platform — helps companies make their models more accurate. Google DeepMind and Snowflake are customers. Founded October 2024.",
    color: "#0d9488",
    url: "https://deccan.ai",
  },
  {
    id: "epic-microsystems",
    name: "EPIC Microsystems",
    city: "San José",
    category: "chip",
    round: "Series A",
    amount: "$21M",
    date: "2026-03-25",
    tagline: "Vertical power delivery chips for AI data centers. Founded by engineers who pioneered switched-capacitor power in mobile chips.",
    color: "#1e3a5f",
    url: "https://epicmicro.com",
  },
  {
    id: "cylake",
    name: "Cylake",
    city: "Sunnyvale",
    category: "security",
    round: "Seed",
    amount: "$45M",
    date: "2026-03-05",
    tagline: "On-premises AI-native cybersecurity for regulated industries — no public cloud required. Founded by Nir Zuk (Palo Alto Networks), Wilson Xu, and Udi Shamir (SentinelOne).",
    color: "#282F4D",
    url: "https://cylake.com",
  },
  {
    id: "crafting",
    name: "Crafting",
    city: "Palo Alto",
    category: "software",
    round: "Seed",
    amount: "$5.5M",
    date: "2026-03-09",
    tagline: "Engineering infrastructure for AI agents and human engineers to write and ship code inside production-like environments. Customers include Brex, Faire, and Webflow.",
    color: "#475569",
    url: "https://crafting.dev",
  },
  {
    id: "chipagents",
    name: "ChipAgents",
    city: "Santa Clara",
    category: "chip",
    round: "Series A1",
    amount: "$50M",
    date: "2026-02-17",
    tagline: "Agentic AI platform for semiconductor design and verification. Autonomous AI agents woven into production chip design workflows at 80+ leading chip companies. The oversubscribed $50M Series A1, led by TSMC-backed Matter Venture Partners, brought total funding to $74M.",
    color: "#7c3aed",
    url: "https://chipagents.ai",
  },
  {
    id: "mojo-vision",
    name: "Mojo Vision",
    city: "Cupertino",
    category: "hardware",
    round: "Strategic",
    amount: "$17.5M",
    date: "2026-03-25",
    tagline: "Micro-LED display and optical interconnect tech. Pivoting to AI data center optical I/O in partnership with Marvell Technology, alongside XR/AR displays.",
    color: "#2563eb",
    url: "https://www.mojo.vision",
  },
  {
    id: "dazzle-ai",
    name: "Dazzle AI",
    city: "Palo Alto",
    category: "software",
    round: "Seed",
    amount: "$8M",
    date: "2025-12-23",
    tagline: "Personal AI assistant platform founded by Marissa Mayer (ex-Google, ex-Yahoo). Closing the gap between what people want to do and what they can actually do with AI.",
    color: "#d97706",
    url: "https://dazzle.ai",
  },
  {
    id: "axiado",
    name: "Axiado",
    city: "San José",
    category: "security",
    round: "Series C+",
    amount: "$100M",
    date: "2025-12-01",
    tagline: "Chips that embed AI security monitoring directly into data center control hardware — protecting agentic AI infrastructure at the silicon level. Growing 38% year over year.",
    color: "#DC2626",
    url: "https://axiado.com",
  },
  {
    id: "vinci",
    name: "Vinci",
    city: "Palo Alto",
    category: "eda",
    round: "Seed + Series A",
    amount: "$46M",
    date: "2025-12-02",
    tagline: "Physics-based AI foundation model for semiconductor design and simulation — 1,000x faster than traditional FEA solvers, without meshing or hallucinations. Stanford PhD-founded, Eclipse + Xora-backed. Already deployed at three leading chip manufacturers.",
    color: "#6d28d9",
    url: "https://getvinci.ai",
  },
  {
    id: "lyte",
    name: "Lyte",
    city: "Sunnyvale",
    category: "hardware",
    round: "Seed",
    amount: "$107M",
    date: "2026-01-05",
    tagline: "The visual brain for robots. Ex-Apple Face ID engineers building 4D perception systems for humanoid robots. Emerged from stealth January 2026 — CES 2026 Best of Innovation winner.",
    color: "#8B5CF6",
    url: "https://lyte.ai",
  },
  {
    id: "sunday-robotics",
    name: "Sunday",
    city: "Mountain View",
    category: "robotics",
    round: "Series B",
    amount: "$165M",
    date: "2026-03-12",
    tagline: "Building Memo, a household robot that does dishes, laundry, and tidying. $1.15B valuation (Coatue-led). Beta launches late 2026 with 3,000+ on waitlist — humanoid robots for the home, made in Mountain View.",
    color: "#F59E0B",
    url: "https://www.sunday.ai",
  },
  {
    id: "xscape-photonics",
    name: "Xscape Photonics",
    city: "Santa Clara",
    category: "chip",
    round: "Series A ext.",
    amount: "$37M",
    date: "2026-03-11",
    tagline: "Generates eight wavelengths of laser light on a single silicon photonics chip — its CombX technology lets AI data centers push far more data down each optical fiber, easing the bandwidth bottleneck between GPUs. The extension (led by Addition, with NVIDIA and IAG Capital continuing) brings the Series A to $81M; founded by Columbia University photonics researchers.",
    color: "#06B6D4",
    url: "https://www.xscapephotonics.com",
  },
  {
    id: "eridu",
    name: "Eridu",
    city: "Saratoga",
    category: "network",
    round: "Series A",
    // The March 10 release gives cumulative funding. The March 19 Form D
    // records $187,486,789 sold out of a $200M offering at filing.
    // https://eridu.ai/pr/eridu-emerges-from-stealth-with-over-200m-in-funding/
    // https://www.sec.gov/Archives/edgar/data/2120907/000212090726000002/xslFormDX01/primary_doc.xml
    amount: "Undisclosed",
    date: "2026-03-10",
    tagline: "The Saratoga company develops networking hardware for AI data centers. Its March launch disclosed more than $200M in total funding. Socratic Partners and John Doerr were among the new Series A’s five co-leads.",
    color: "#0EA5E9",
    url: "https://eridu.ai",
  },
  {
    id: "matx",
    name: "MatX",
    city: "Mountain View",
    category: "chip",
    round: "Series B",
    amount: "$500M",
    date: "2026-02-24",
    tagline: "Building AI chips for LLM training claimed to be 10× more efficient than Nvidia GPUs. Founded by ex-Google hardware engineers; manufacturing via TSMC with first chips targeting 2027.",
    color: "#7C3AED",
    url: "https://matx.com",
  },
  {
    id: "ayar-labs",
    name: "Ayar Labs",
    city: "San José",
    category: "chip",
    round: "Series E",
    amount: "$500M",
    date: "2026-03-03",
    tagline: "Co-packaged optics (CPO) pioneer replacing copper interconnects with light in AI data centers — cutting latency and power at scale. Backed by AMD, NVIDIA, and MediaTek.",
    color: "#06B6D4",
    url: "https://ayarlabs.com",
  },
  {
    id: "kai-security",
    name: "Kai",
    city: "San José",
    category: "security",
    // Evolution Equity Partners, the lead investor, described the $125M as combined seed and Series A funding.
    // https://www.linkedin.com/posts/evolution-equity-partners_in-2025-alone-ai-startups-raised-76-billion-activity-7445468048062513154-fK85
    round: "Seed + Series A",
    amount: "$125M",
    date: "2026-03-10",
    tagline: "Agentic AI cybersecurity platform autonomously handling threat detection and response across IT and OT environments. Emerged from stealth March 2026; co-founded by Claroty and SecurityMatters veterans.",
    color: "#EA580C",
    url: "https://www.kai.security/resources/kai-emerges-from-stealth",
  },
  {
    id: "rhoda-ai",
    name: "Rhoda AI",
    city: "Palo Alto",
    category: "robotics",
    round: "Series A",
    amount: "$450M",
    date: "2026-03-10",
    tagline: "Industrial robotics foundation model trained on internet-scale video — enabling robots to adapt to real-world manufacturing and logistics without lab conditions. $1.7B valuation; led by Premji Invest and Khosla Ventures.",
    color: "#059669",
    url: "https://rhoda.ai",
  },
  {
    id: "imperative-care",
    name: "Imperative Care",
    city: "Campbell",
    category: "medtech",
    round: "Convertible",
    amount: "$100M",
    date: "2026-03-17",
    tagline: "Medical devices for stroke and vascular disease treatment — the Zoom Stroke System, Symphony, and Prodigy thrombectomy portfolios save lives faster. Building Telos, a robotic platform for standardized endovascular procedures. Campbell-based, founded 2015.",
    color: "#0369a1",
    url: "https://imperativecare.com",
  },
  {
    id: "genspark",
    name: "Genspark",
    city: "Palo Alto",
    category: "ai",
    round: "Series B ext.",
    amount: "$100M",
    date: "2026-06-17",
    tagline: "AI-agent startup whose Genspark Super Agent autonomously runs multi-step knowledge work — research, slide decks, documents, and web tasks. This Series B extension brought total Series B funding to $485M and total funding to $645M at a $2.6B valuation, with Sozo Ventures, UpHonest Capital, and Mirae Asset joining. Founded by ex-Baidu exec Eric Jing, former CEO of Baidu's Xiaodu.",
    color: "#7c3aed",
    url: "https://genspark.ai",
  },
  {
    id: "neye-ai",
    name: "nEye.ai",
    city: "Santa Clara",
    category: "network",
    round: "Series C",
    amount: "$80M",
    date: "2026-04-14",
    tagline: "Optical Circuit Switches (OCS) for AI data center networking — combining silicon photonics and MEMS technology to replace electrical switches with light, delivering lower latency, higher bandwidth, and dramatically less power. Backed by Sutter Hill Ventures, CapitalG (Google), M12 (Microsoft), and Socratic Partners.",
    color: "#0ea5e9",
    url: "https://neye.ai",
  },
  {
    id: "sifive",
    name: "SiFive",
    city: "Santa Clara",
    category: "chip",
    round: "Series G",
    amount: "$400M",
    date: "2026-04-09",
    tagline: "RISC-V chip designer challenging Arm in AI data centers — $400M oversubscribed Series G backed by Nvidia, Apollo, and T. Rowe Price at a $3.65B valuation. CEO Patrick Little says this is the final round before an IPO.",
    color: "#1d4ed8",
    url: "https://sifive.com",
  },
  {
    id: "elorian",
    name: "Elorian",
    city: "Palo Alto",
    category: "ai",
    round: "Seed",
    amount: "$55M",
    date: "2026-04-09",
    tagline: "Visual reasoning AI that understands the world directly through images — no text translation step. Founded by ex-Google DeepMind researchers led by Andrew Dai; backed by NVIDIA, Menlo Ventures, and Altimeter at a $300M valuation.",
    color: "#6366f1",
    url: "https://elorian.ai",
  },
  {
    id: "sima-ai",
    name: "SiMa.ai",
    city: "San José",
    category: "chip",
    round: "Strategic Investment",
    amount: "Undisclosed",
    date: "2026-04-08",
    tagline: "Physical AI chips for edge deployment — Micron Technology invested to combine SiMa.ai's Modalix MLSoC with Micron's LPDDR5X memory, targeting robotics, autonomous systems, and industrial automation. Partners include Arm, TSMC, Synopsys, and Wind River.",
    color: "#0d9488",
    url: "https://sima.ai",
  },
  {
    id: "aria-networks",
    name: "Aria Networks",
    city: "Palo Alto",
    category: "network",
    round: "Series A",
    amount: "$125M",
    date: "2026-04-07",
    tagline: "AI-native networking infrastructure purpose-built for large GPU clusters — hardware + software that maximizes token efficiency across Nvidia and Google chips. Emerged from stealth April 2026 with customer deployments already underway. Founded by Mansour Karam, who previously built and sold Apstra to Juniper for ~$190M.",
    color: "#0369a1",
    url: "https://arianetworks.com",
  },
  {
    id: "alcatraz-ai",
    name: "Alcatraz",
    city: "Cupertino",
    category: "security",
    round: "Series B",
    amount: "$50M",
    date: "2026-04-02",
    tagline: "Facial authentication for building access — replaces badge readers with privacy-preserving AI that verifies identity without storing photos. Founded by Vince Gaydarzhiev, who led Face ID hardware prototyping at Apple. 300% YoY data center growth; deployed at Fortune 100 companies, U.S. airports, and NFL stadiums.",
    color: "#1d4ed8",
    url: "https://www.alcatraz.ai",
  },
  {
    id: "mind-robotics",
    name: "Mind Robotics",
    city: "Palo Alto",
    category: "robotics",
    round: "Series B",
    amount: "$400M",
    date: "2026-05-13",
    tagline: "Rivian CEO RJ Scaringe's industrial-robotics spinoff — foundation models, purpose-built robots, and deployment infrastructure for dexterous manufacturing tasks. A $400M Series B led by Kleiner Perkins pushed total funding past $1B in six months at a $3.4B valuation.",
    color: "#7c3aed",
    url: "https://www.mindrobotics.com",
  },
  {
    id: "sycamore",
    name: "Sycamore",
    city: "Palo Alto",
    category: "saas",
    round: "Seed",
    amount: "$65M",
    date: "2026-03-30",
    tagline: "Enterprise AI agent operating system with built-in security, governance, and human oversight. Founded by Sri Viswanath (former Atlassian CTO); co-led by Coatue and Lightspeed.",
    color: "#16a34a",
    url: "https://sycamore.so",
  },
  {
    id: "axiom-math-ai",
    name: "Axiom Math",
    city: "Palo Alto",
    category: "ai",
    round: "Series A",
    amount: "$200M",
    date: "2026-03-12",
    tagline:
      "AI that generates formally verified code and mathematical proofs in the Lean language — every output carries a machine-checkable guarantee of correctness instead of the plausible-but-unproven answers a typical model returns. Founded by Carina Hong, a Morgan Prize–winning mathematician who left a Stanford J.D./Ph.D. program; the company's prover scored a perfect 12/12 on the Putnam exam in late 2025. Menlo Ventures led the $200M Series A at a $1.6B post-money valuation, on top of a $64M seed (≈$264M raised to date).",
    color: "#6d28d9",
    url: "https://axiommath.ai",
  },
  {
    id: "palebluedot-ai",
    name: "PaleBlueDot AI",
    city: "Palo Alto",
    category: "cloud",
    round: "Series B",
    amount: "$150M",
    date: "2026-01-28",
    tagline: "AI compute platform that brokers spare GPU capacity to AI companies and builds dedicated GPU clusters for enterprises — making large-scale compute faster and cheaper to access. The Series B (B Capital) valued the Palo Alto company at over $1B; revenue grew more than 10× in the prior year.",
    color: "#2563eb",
    url: "https://www.palebluedot.ai",
  },
  {
    id: "also-ev",
    name: "Also",
    city: "Palo Alto",
    category: "hardware",
    round: "Series C",
    amount: "$200M",
    date: "2026-03-31",
    tagline: "Rivian spinoff building small electric vehicles for last-mile mobility and autonomous delivery. Products include the TM-B e-bike and TM-Q autonomous delivery quad. Hit $1B valuation with DoorDash as a partner and investor — the future of South Bay food delivery may roll on Also wheels.",
    color: "#16a34a",
    url: "https://ridealso.com",
  },
  {
    id: "jetstream-security",
    name: "JetStream Security",
    city: "Santa Clara",
    category: "security",
    round: "Seed",
    amount: "$34M",
    date: "2026-03-04",
    tagline: "AI governance and security platform giving enterprises real-time visibility into how AI agents and tools operate — before they go rogue. Founded by veterans from CrowdStrike, Attivo Networks, SentinelOne, and Cohesity. Backed by Redpoint Ventures and the CrowdStrike Falcon Fund.",
    color: "#1d4ed8",
    url: "https://jetstream.security",
  },
  {
    id: "articul8-ai",
    name: "Articul8 AI",
    city: "Santa Clara",
    category: "software",
    round: "Series B",
    amount: "$70M",
    date: "2026-01-07",
    tagline: "Enterprise generative AI platform spun out of Intel in 2023. Helps large regulated-industry companies deploy private, on-premises AI without sending data to public clouds. Reached a $500M valuation in this round, led by Adara Ventures — former Intel CEO Pat Gelsinger is among the backers.",
    color: "#0f172a",
    url: "https://articul8.ai",
  },
  // Upscale AI's Jan 2026 $200M Series A was deduped into the June 2026
  // $190M Series A-1 extension entry above (id "upscale-ai", same company /
  // Santa Clara / network). The newer entry carries the full arc — $500M
  // total, $2B valuation. Keeping both double-counted the company in the
  // funding grid/ticker and inflated the YTD "raised" headline by $200M.
  {
    id: "etched",
    name: "Etched",
    city: "San José",
    category: "chip",
    round: "Series C",
    amount: "$300M",
    date: "2026-07-23",
    tagline: "AI inference chips purpose-built for transformer models — the 'Sohu' chip does only what transformers need, delivering dramatic efficiency gains over general-purpose GPUs. The $300M Series C, led by Sequoia with a16z, Jane Street, and SK Hynix joining, values Etched at $10.3B — roughly double its December mark in about seven months — against some $1B in inference-chip orders. Founded 2022 by two Harvard dropouts; recently opened an 80,000-sq-ft San José facility minutes from HQ to scale production. Going after Nvidia from San José.",
    color: "#7c3aed",
    url: "https://etched.com",
  },
  {
    id: "qualified-health",
    name: "Qualified Health",
    city: "Palo Alto",
    category: "medtech",
    round: "Series B",
    amount: "$125M",
    date: "2026-03-25",
    tagline: "Enterprise AI platform for health systems — a secure operating layer that unifies workflows, AI models, and governance across hospital networks. 500K users at 16 health systems including Mercy, Emory, and UT System. Co-founded by Beau Norgeot (former VP of AI at Elevance) and Nirav Shah (Stanford Medicine). NEA-led $125M round brings total raised to $155M.",
    color: "#0369a1",
    url: "https://www.qualifiedhealthai.com",
  },
  {
    id: "ricursive-intelligence",
    name: "Ricursive Intelligence",
    city: "Palo Alto",
    category: "chip",
    round: "Series A",
    amount: "$300M",
    date: "2026-01-26",
    tagline: "AI platform that automates semiconductor design — a recursive self-improvement loop where AI designs the chips that power the next generation of AI. Founded by ex-Google Brain researchers Anna Goldie and Azalia Mirhoseini less than two months before closing this round at a $4B valuation. Lightspeed led; DST Global, Nvidia NVentures, Felicis, and Sequoia participated.",
    color: "#7c3aed",
    url: "https://www.ricursive.com",
  },
  {
    id: "eliyan",
    name: "Eliyan",
    city: "Santa Clara",
    category: "chip",
    round: "Strategic",
    amount: "$50M",
    date: "2026-01-28",
    tagline: "Chiplet interconnect pioneer whose NuLink™ and NuGear™ chiplet families let AI chips share memory and bandwidth across die boundaries — breaking the I/O bottleneck that constrains next-gen AI scale. Backed by AMD, Arm, Meta, Coherent, Samsung Catalyst Fund, and Intel Capital. Every major AI hardware player is betting on chiplets, and Eliyan builds the glue that holds them together.",
    color: "#0369a1",
    url: "https://eliyan.com",
  },
  {
    id: "ethernovia",
    name: "Ethernovia",
    city: "San José",
    category: "chip",
    round: "Series B",
    amount: "$90M+",
    date: "2026-01-20",
    tagline: "Ethernet-based packet processors that act as the nervous system for physical AI — collecting and routing sensor data in real time for autonomous vehicles, robots, and intelligent machines. Backed by Maverick Silicon, Porsche SE, and Qualcomm Ventures. The company targets the latency and bandwidth demands of next-gen ADAS and robotic perception systems.",
    color: "#0f766e",
    url: "https://www.ethernovia.com",
  },
  {
    id: "gsme",
    name: "GSME",
    city: "San José",
    category: "chip",
    round: "Series B",
    amount: "$35M",
    date: "2026-01-06",
    tagline: "Advanced semiconductor packaging platform for AI and HPC workloads — CoWoS-class packaging services, supply chain visibility, and AI-driven decision tooling. Backed by Maverick Silicon. Targets the gap between chip design and high-volume manufacturing that's holding back AI hardware scale-out.",
    color: "#0369a1",
    url: "https://www.gsme.com",
  },
  {
    id: "primemas",
    name: "Primemas",
    city: "Santa Clara",
    category: "chip",
    round: "Series B",
    amount: "$72M",
    date: "2026-01-13",
    tagline: "Fabless semiconductor company building 'Hublet' chiplets — a new class of hub chip that bridges compute and memory over CXL for AI training and inference. Claims 40x TCO improvement in AI data centers. Backed by Micron Technology and Korea Development Bank.",
    color: "#7c3aed",
    // The company's financing counsel confirms the round. The company site fails TLS validation on some clients.
    url: "https://www.sidley.com/en/newslanding/newsannouncements/2026/01/sidley-represents-primemas-in-us-72-million-series-b-financing",
  },
  {
    id: "hyfix",
    name: "HYFIX Spatial Intelligence",
    city: "Santa Clara",
    category: "chip",
    round: "Seed",
    amount: "$15M",
    date: "2026-04-15",
    tagline: "American-made system-on-a-chip for autonomous drones and robots — integrates flight control, positioning, communications, and onboard computing into one platform. Built to operate when GPS fails. Backed by Craft Ventures and Sky Dayton (EarthLink founder).",
    color: "#1d4ed8",
    url: "https://hyfix.ai",
  },
  // Note: Zūm ($100M strategic, Apr 2026) was dropped — HQ is Redwood City
  // (San Mateo County / mid-Peninsula), not the South Bay. Same boundary
  // call as Signos above. If coverage ever extends north of Redwood City,
  // re-add.
  {
    id: "sonire-therapeutics",
    name: "Sonire Therapeutics",
    city: "Palo Alto",
    category: "medtech",
    round: "Series A",
    amount: "$18M",
    date: "2026-04-15",
    tagline: "Sonire Therapeutics, headquartered in Palo Alto, is developing an investigational focused ultrasound device for pancreatic cancer. The device received FDA Breakthrough Device Designation in 2024. Santé Ventures led the Series A with Japanese co-investors.",
    color: "#0369a1",
    // Sonire's release is datelined April 15 in Palo Alto and identifies the city as its headquarters.
    url: "https://www.sonire-therapeutics.com/en/series_a_finance/",
  },
  {
    id: "neocognition",
    name: "NeoCognition",
    city: "Palo Alto",
    category: "ai",
    round: "Seed",
    amount: "$40M",
    date: "2026-04-21",
    tagline: "Self-improving AI agents that continuously learn and specialize toward expert-level intelligence — without constant retraining. Emerged from stealth April 21, 2026; co-led by Cambium Capital and Walden Catalyst Ventures with Vista Equity, Intel CEO Lip-Bu Tan, and Databricks co-founder Ion Stoica as backers.",
    color: "#7c3aed",
    url: "https://neocognition.ai",
  },
  // Note: this entry was the April 21 2026 "$76M Series B ext." card, updated in
  // place on 2026-08-12 rather than duplicated. The August 10 announcement is a
  // further extension of the SAME Series B — the release is headlined "Point2
  // Completes $136M Series B Funding" and gives a cumulative total, not a
  // separate raise, so a second card would restate money the April card already
  // counted (the Upscale AI mistake noted further down). One card, current
  // total. HQ verified in coverage: the Business Wire release datelines "SAN
  // JOSE, Calif., August 10, 2026" and the About boilerplate says San José.
  // A WOWTALE write-up (Aug 12) claims "$80M extension, $140M cumulative";
  // that conflicts with the company's own release on both numbers — primary
  // source wins, so $136M total stands. The release does not break out how much
  // of the $136M is new money in this tranche, so don't invent a delta figure.
  {
    id: "point2-technology",
    name: "Point2 Technology",
    city: "San José",
    category: "chip",
    round: "Series B",
    amount: "$136M",
    date: "2026-08-10",
    tagline:
      "Inside an AI rack, the copper cables tying accelerators together are running out of room — push the data rate up and the reach collapses, so racks get denser and hotter to keep the wires short. Point2's e-Tube platform sends that traffic as radio through a plastic waveguide instead of as electrical signal down copper, which its chips drive at roughly ten times the reach at a third of the power with near-zero added latency. It closed out a $136M Series B on August 10, adding a further extension led by Korea's LB Investment with Arm coming in as a new strategic investor and Maverick Silicon following on, alongside an existing roster that includes NVIDIA's NVentures, UMC Capital, Molex, and Bosch Ventures. The money goes to engineering, systems, operations, and go-to-market as the company commercializes three form factors — Active RF Cables plus near-packaged and co-packaged e-Tube — for the next generation of rack-scale compute.",
    color: "#0284c7",
    url: "https://point2tech.com",
  },
  {
    id: "creao-ai",
    name: "Creao AI",
    city: "Cupertino",
    category: "ai",
    round: "Seed ext.",
    amount: "$10M",
    date: "2026-04-17",
    tagline: "AI agent platform where users chat to create autonomous 'Super Agents' with persistent memory and 24/7 execution — no coding required. Backed by Prosperity7 Ventures (Aramco), Monolith, and HongShan; amassed 200K organic users in under a year. Total raised: $25M.",
    color: "#7c3aed",
    url: "https://creao.ai",
  },
  {
    id: "simile",
    name: "Simile",
    city: "Palo Alto",
    category: "ai",
    round: "Series A",
    amount: "$100M",
    date: "2026-02-12",
    tagline: "AI simulation platform that creates digital twins of real consumers — letting companies stress-test new products, UI changes, and pricing moves against synthetic populations before talking to a single real customer. Led by Index Ventures; Fei-Fei Li and Andrej Karpathy are investors. Emerged from stealth February 2026.",
    color: "#4f46e5",
    url: "https://www.simile.com",
  },
  {
    id: "lightwheel-ai",
    name: "Lightwheel",
    city: "Santa Clara",
    category: "robotics",
    round: "Series A",
    amount: "$138M",
    date: "2026-03-01",
    tagline: "Synthetic data platform for training and evaluating robotic AI — generates high-fidelity simulated environments so robots learn real-world tasks without requiring millions of expensive physical experiments. $1B valuation on Series A; building the data infrastructure layer that humanoid robot companies depend on.",
    color: "#7c3aed",
    url: "https://lightwheel.ai",
  },
  {
    id: "scout-ai",
    name: "Scout AI",
    city: "Sunnyvale",
    category: "ai",
    round: "Series A",
    amount: "$100M",
    date: "2026-04-29",
    tagline: "Builds FURY, a foundation model that coordinates autonomous unmanned systems across air, land, and sea for defense customers. Reported as the largest U.S. defense-tech Series A to date.",
    color: "#1e3a5f",
    url: "https://scoutco.ai",
  },
  {
    id: "parallel-web-systems",
    name: "Parallel Web Systems",
    city: "Palo Alto",
    category: "ai",
    round: "Series B",
    amount: "$100M",
    date: "2026-04-29",
    tagline: "Web search and research APIs that let AI agents pull fresh, structured data from the open internet. The Series B (Sequoia) doubled its valuation to $2B just five months after the prior raise.",
    color: "#0369a1",
    url: "https://parallel.ai",
  },
  {
    id: "astrocade",
    name: "Astrocade",
    city: "Los Altos",
    category: "ai",
    round: "Series B",
    amount: "$56M",
    date: "2026-05-05",
    tagline: "Turns plain-language prompts into playable interactive games with no coding, and is building a creator economy around user-generated titles. The Sequoia-led round funds the platform plus a $10M creator fund.",
    color: "#7c3aed",
    url: "https://www.astrocade.com",
  },
  {
    id: "tessera-labs",
    name: "Tessera Labs",
    city: "San José",
    category: "ai",
    round: "Series A",
    amount: "$60M",
    date: "2026-05-06",
    tagline: "AI-native platform that automates enterprise ERP modernization, compressing multi-year migration projects into weeks. The Series A was led by Andreessen Horowitz.",
    color: "#0d9488",
    url: "https://www.tesseralabs.ai",
  },
  {
    id: "sprouts-ai",
    name: "Sprouts.ai",
    city: "Palo Alto",
    category: "ai",
    round: "Pre-Series A",
    amount: "$9M",
    date: "2026-05-15",
    tagline: "Autonomous revenue agents that run B2B go-to-market workflows on top of proprietary account data, surfacing qualified leads and trimming sales-tooling spend. Raised a pre-Series A led by True Global Ventures and Accel.",
    color: "#16a34a",
    url: "https://sprouts.ai",
  },
  {
    id: "nectar-social",
    name: "Nectar Social",
    city: "Palo Alto",
    category: "saas",
    round: "Series A",
    amount: "$30M",
    date: "2026-05-13",
    tagline: "An agentic marketing platform — autonomous AI agents that handle social, moderation, creator, and commerce workflows for brands. The Series A (Menlo Ventures) funds engineering and applied-AI hiring.",
    color: "#9333ea",
    url: "https://www.nectarsocial.com",
  },
  {
    id: "unframe",
    name: "Unframe",
    city: "Cupertino",
    category: "saas",
    round: "Series B",
    amount: "$50M",
    date: "2026-05-19",
    tagline: "Managed AI delivery platform that helps enterprises go from concept to deployment in days instead of months. Crossed $100M in total contract value inside its first year, capped by this Series B.",
    color: "#4f46e5",
    url: "https://www.unframe.ai",
  },
  // Hark tagline updated 2026-10-14: the "first multimodal models due this
  // summer" line had expired. Hark Pro launched Oct 6 2026 (hark.com lists the
  // app; TechRepublic, The Rundown, Fast Company cover the launch and the 2027
  // hardware plan).
  {
    id: "hark",
    name: "Hark",
    city: "Palo Alto",
    category: "ai",
    round: "Series A",
    amount: "$700M",
    date: "2026-05-21",
    tagline: "Brett Adcock's (Figure AI, Archer Aviation) new lab building a universal personal AI interface paired with custom hardware. Its first product, the free Hark Pro assistant app, launched October 6 on web, iOS, and Android; Hark says devices will follow in 2027. The $700M Series A — led by Parkway Venture Capital with NVIDIA, AMD Ventures, Brookfield, Qualcomm Ventures, Intel Capital, and Salesforce Ventures all in — valued the then-secretive startup at $6B.",
    color: "#4338ca",
    url: "https://hark.com",
  },
  {
    id: "countable-labs",
    name: "Countable Labs",
    city: "Palo Alto",
    category: "medtech",
    round: "Venture",
    amount: "$26M",
    date: "2026-05-28",
    tagline: "Single-molecule, counting-based PCR platform that claims roughly 10× the sensitivity of conventional PCR for cell and gene therapy, minimal residual disease testing, and biomarker validation. ARCH Venture Partners led the oversubscribed round, with F-Prime Capital and Primer Ventures.",
    color: "#0891b2",
    url: "https://countablelabs.com",
  },
  {
    id: "deepinfra",
    name: "DeepInfra",
    city: "Palo Alto",
    category: "cloud",
    round: "Series B",
    amount: "$107M",
    date: "2026-05-04",
    tagline: "Runs the GPU infrastructure that lets developers serve open-source and agentic AI models at production scale — now handling close to five trillion tokens a week. The $107M Series B (co-led by 500 Global and Georges Harik, with Nvidia, Samsung Next, and Supermicro) follows a 25× jump in volume since its Series A.",
    color: "#1d4ed8",
    url: "https://deepinfra.com",
  },
];

// Employment stats for the header. The view calculates funding stats from the
// rounds available through the current Pacific calendar day.
const trackedJobsK = RANKED_TECH_EMPLOYERS.reduce((total, company) => total + company.sccEmployeesK, 0);
const leadingEmployers = CHART_DATA.slice(0, 2);

export const TECH_PULSE = [
  {
    value: `~${Math.round(trackedJobsK)}K`,
    label: "Jobs covered by estimates",
    note: "Known worksites in Santa Clara County",
  },
  {
    value: leadingEmployers.map(({ name }) => name).join(" & "),
    label: "Largest employers tracked",
    note: `About ${leadingEmployers.map(({ headcount }) => `${headcount.toLocaleString("en-US")}K`).join(" and ")} local jobs, respectively`,
  },
];

// ── Tech Milestones — "This Week in Silicon Valley History" ─────────────────
// Anniversaries and landmarks keyed by month + day window.
// Each milestone has a window: show it if today is within [month/day ± 7 days].

export interface TechMilestone {
  id: string;
  company: string;
  city: string;           // headquarters city
  foundedYear: number;
  month: number;          // 1-12
  day: number;            // 1-31
  tagline: string;        // one-line company description
  anniversaryNote: string; // what makes this milestone notable
  url?: string;           // official company URL
  chmExhibit?: string;    // CHM exhibit title if one exists
  defunct?: boolean;      // true if company no longer exists as independent entity
}

export const TECH_MILESTONES: TechMilestone[] = [
  {
    id: "apple",
    company: "Apple",
    city: "Cupertino",
    foundedYear: 1976,
    month: 4,
    day: 1,
    tagline: "Consumer electronics, software, and services — founded in the garage of the Jobs family home in Los Altos.",
    anniversaryNote: "Apple celebrates its {ordinal} anniversary this month. From the garage at 2066 Crist Drive in Los Altos — a designated historic resource, and the Cupertino company's actual birthplace — to the first company ever valued at $3 trillion, it's the most consequential story in Silicon Valley history.",
    url: "https://en.wikipedia.org/wiki/History_of_Apple_Inc.",
    chmExhibit: "Apple at 50",
  },
  {
    id: "nvidia",
    company: "NVIDIA",
    city: "Santa Clara",
    foundedYear: 1993,
    month: 4,
    day: 5,
    tagline: "GPU pioneer and AI accelerator giant headquartered in Santa Clara.",
    anniversaryNote: "NVIDIA was founded April 5, 1993 — {years} years ago this week. Jensen Huang's bet on parallel computing went from gaming GPUs to powering the entire AI revolution.",
    url: "https://en.wikipedia.org/wiki/Nvidia",
  },
  {
    id: "intel",
    company: "Intel",
    city: "Santa Clara",
    foundedYear: 1968,
    month: 7,
    day: 18,
    tagline: "Semiconductor giant that put Silicon in Silicon Valley, founded 1968.",
    anniversaryNote: "Robert Noyce and Gordon Moore founded Intel on July 18, 1968 — the company that literally named the era.",
    url: "https://en.wikipedia.org/wiki/Intel",
  },
  {
    id: "cisco",
    company: "Cisco",
    city: "San José",
    foundedYear: 1984,
    month: 12,
    day: 10,
    tagline: "Networking and cybersecurity giant headquartered in San José.",
    anniversaryNote: "Cisco was founded by Stanford computer scientists in December 1984. Their multi-protocol router helped build the modern internet.",
    url: "https://en.wikipedia.org/wiki/Cisco",
  },
  {
    id: "amd",
    company: "AMD",
    city: "Santa Clara",
    foundedYear: 1969,
    month: 5,
    day: 1,
    tagline: "Chip maker challenging Intel and NVIDIA across CPUs, GPUs, and AI accelerators.",
    anniversaryNote: "AMD was founded May 1, 1969 by Jerry Sanders. Now one of Santa Clara's most important semiconductor companies.",
    url: "https://en.wikipedia.org/wiki/AMD",
  },
  {
    id: "hp",
    company: "HP",
    city: "Palo Alto",
    foundedYear: 1939,
    month: 1,
    day: 1,
    tagline: "Silicon Valley's original company, born in a Palo Alto garage in 1939.",
    anniversaryNote: "Hewlett-Packard is often called the original Silicon Valley startup — Bill Hewlett and Dave Packard started it in a rented Palo Alto garage. That garage is now a California Historical Landmark.",
    url: "https://en.wikipedia.org/wiki/HP_Garage",
  },
  {
    id: "google",
    company: "Google",
    city: "Mountain View",
    foundedYear: 1998,
    month: 9,
    day: 4,
    tagline: "Search, cloud, and AI giant anchoring Mountain View's economy.",
    anniversaryNote: "Google was incorporated September 4, 1998 — Larry Page and Sergey Brin's Stanford research project became the world's most powerful information company.",
    url: "https://en.wikipedia.org/wiki/Google",
  },
  {
    id: "yahoo",
    company: "Yahoo",
    city: "Sunnyvale",
    foundedYear: 1995,
    month: 3,
    day: 2,
    tagline: "Pioneer internet portal founded at Stanford and based in Sunnyvale for decades.",
    anniversaryNote: "Yahoo was incorporated March 2, 1995 by Jerry Yang and David Filo — a generation of South Bay residents built their internet habits around this Sunnyvale company.",
    url: "https://en.wikipedia.org/wiki/Yahoo!",
  },
  {
    id: "netflix",
    company: "Netflix",
    city: "Los Gatos",
    foundedYear: 1997,
    month: 8,
    day: 29,
    tagline: "Streaming giant headquartered in Los Gatos, transforming home entertainment.",
    anniversaryNote: "Netflix was founded August 29, 1997 in Scotts Valley. Now a Los Gatos company that changed how the world watches TV and film.",
    url: "https://en.wikipedia.org/wiki/Netflix",
  },
  {
    id: "intuit",
    company: "Intuit",
    city: "Mountain View",
    foundedYear: 1983,
    month: 4,
    day: 1,
    tagline: "Makers of TurboTax and QuickBooks — the financial software backbone of millions of households and small businesses.",
    anniversaryNote: "Intuit was founded in April 1983 by Scott Cook and Tom Proulx in Palo Alto. TurboTax and QuickBooks together reach over 100 million customers — from every South Bay household filing taxes to every small business on Castro Street.",
    url: "https://en.wikipedia.org/wiki/Intuit",
  },
  {
    id: "sun-microsystems",
    company: "Sun Microsystems",
    city: "Mountain View",
    foundedYear: 1982,
    month: 2,
    day: 24,
    tagline: "Founded at Stanford in 1982, Sun built the workstations and servers that powered the internet age before Oracle acquired it in 2010.",
    anniversaryNote: "Sun Microsystems was founded February 24, 1982, by Stanford students Scott McNealy, Andy Bechtolsheim, and Vinod Khosla. 'The network is the computer' was their rallying cry — and they were right. Java and Solaris are Sun's lasting contributions to computing.",
    url: "https://en.wikipedia.org/wiki/Sun_Microsystems",
    defunct: true,
  },
  {
    id: "vmware",
    company: "VMware",
    city: "Palo Alto",
    foundedYear: 1998,
    month: 2,
    day: 10,
    tagline: "Palo Alto startup that invented x86 virtualization — making one computer run as many, unlocking the cloud computing era.",
    anniversaryNote: "VMware was founded February 10, 1998, in Palo Alto by Diane Greene, Mendel Rosenblum, Scott Devine, Ellen Wang, and Edouard Bugnion. Their virtualization software made it possible to run multiple operating systems on a single machine — the foundational technology behind every cloud server, DevOps pipeline, and containerized app that followed. EMC acquired it in 2004 for $625 million; Broadcom acquired it in 2023 for $69 billion.",
    url: "https://en.wikipedia.org/wiki/VMware",
  },
  {
    id: "ebay",
    company: "eBay",
    city: "San José",
    foundedYear: 1995,
    month: 9,
    day: 3,
    tagline: "Pioneer online marketplace launched from a San José living room — eBay proved that strangers on the internet could buy and sell anything.",
    anniversaryNote: "eBay was founded September 3, 1995 by Pierre Omidyar from his San José home. The first item sold was a broken laser pointer for $14.83. By the dot-com boom it was the internet's town square for commerce.",
    url: "https://en.wikipedia.org/wiki/EBay",
  },
  {
    id: "adobe",
    company: "Adobe",
    city: "San José",
    foundedYear: 1982,
    month: 12,
    day: 2,
    tagline: "Creative software giant headquartered in San José — Photoshop, Acrobat, and Premiere touch nearly every piece of digital content ever made.",
    anniversaryNote: "Adobe was founded December 2, 1982 by John Warnock and Charles Geschke after leaving Xerox PARC. Named after Adobe Creek in Los Altos, the company's PostScript language revolutionized desktop publishing and set the stage for the creative software industry.",
    url: "https://en.wikipedia.org/wiki/Adobe_Inc.",
  },
  {
    id: "netscape",
    company: "Netscape",
    city: "Mountain View",
    foundedYear: 1994,
    month: 4,
    day: 4,
    tagline: "The web browser that launched the commercial internet — founded in Mountain View by the team behind NCSA Mosaic.",
    anniversaryNote: "Netscape was incorporated April 4, 1994 as Mosaic Communications Corporation by Marc Andreessen and Jim Clark in Mountain View. Before Google, before Facebook, before the iPhone — Netscape Navigator made the web accessible to everyone. Their 1995 IPO ignited the dot-com era and defined Silicon Valley for a generation.",
    url: "https://en.wikipedia.org/wiki/Netscape",
    defunct: true,
  },
  {
    id: "yahoo-ipo",
    company: "Yahoo",
    city: "Sunnyvale",
    foundedYear: 1996,
    month: 4,
    day: 12,
    tagline: "The portal that defined how millions first experienced the web — founded in Santa Clara and headquartered in Sunnyvale.",
    anniversaryNote: "Yahoo went public on April 12, 1996 — {years} years ago this week. The stock nearly tripled on its first day, raising $33.8 million and signaling to the world that the internet was a real business. Jerry Yang and David Filo's directory of websites became the homepage for a generation.",
    url: "https://en.wikipedia.org/wiki/Yahoo",
    defunct: true,
  },
  {
    id: "moores-law",
    company: "Moore's Law",
    city: "Palo Alto",
    foundedYear: 1965,
    month: 4,
    day: 19,
    tagline: "Gordon Moore's 1965 prediction that transistor counts would keep doubling — the principle that powered six decades of Silicon Valley progress.",
    anniversaryNote: "On April 19, 1965, Gordon Moore published 'Cramming more components onto integrated circuits' in Electronics magazine while directing the R&D lab at Fairchild Semiconductor in Palo Alto. The paper predicted chip complexity would double every year; Moore stretched that to roughly every two years in 1975, and the revised version became the metronome of the entire tech industry for 60+ years. Moore later co-founded Intel in Santa Clara. This year marks the {ordinal} anniversary of the paper that defined Silicon Valley's ambition.",
    url: "https://en.wikipedia.org/wiki/Moore%27s_law",
    defunct: false,
  },
  {
    id: "linkedin",
    company: "LinkedIn",
    city: "Mountain View",
    foundedYear: 2003,
    month: 5,
    day: 5,
    tagline: "The world's professional network — launched from Mountain View and now the default platform for 1 billion careers worldwide.",
    anniversaryNote: "LinkedIn launched publicly on May 5, 2003, from its original offices in Mountain View. Founded by Reid Hoffman and co-founders just months after leaving PayPal, LinkedIn pioneered the idea of putting your resume online and connecting with colleagues — before social networking was a category. In 2016, Microsoft acquired it for $26.2 billion, the largest tech acquisition of that year. LinkedIn's DNA is entirely South Bay: founded, built, and scaled from the Peninsula.",
    url: "https://en.wikipedia.org/wiki/Timeline_of_LinkedIn",
  },
  {
    id: "java",
    company: "Java (Sun Microsystems)",
    city: "Mountain View",
    foundedYear: 1995,
    month: 5,
    day: 23,
    tagline: "The programming language that runs on billions of devices — born at Sun Microsystems in Mountain View.",
    anniversaryNote: "On May 23, 1995, Sun Microsystems announced Java at SunWorld '95. James Gosling and his team at Sun's Mountain View headquarters spent years building a language that could run anywhere — 'Write once, run anywhere.' Java went on to power Android apps, enterprise servers, and billions of embedded devices. It's one of the most consequential pieces of software ever written, and it came from Mountain View. This year marks the {ordinal} anniversary of the announcement.",
    url: "https://en.wikipedia.org/wiki/Java_(programming_language)",
    defunct: false,
  },
  {
    id: "intel-4004",
    company: "Intel 4004",
    city: "Santa Clara",
    foundedYear: 1971,
    month: 11,
    day: 15,
    tagline: "The world's first commercial microprocessor — designed at Intel in Santa Clara and published November 15, 1971.",
    anniversaryNote: "On November 15, 1971, Intel published the 4004 — the world's first commercially available microprocessor. Designed by Ted Hoff, Federico Faggin, and Stan Mazor at Intel's Santa Clara facility, it packed 2,300 transistors onto a chip the size of a fingernail. Every CPU, GPU, and smartphone chip today is a direct descendant of this moment. The entire digital age begins here, in Santa Clara.",
    url: "https://en.wikipedia.org/wiki/Intel_4004",
    defunct: false,
  },
  {
    id: "atari-2600",
    company: "Atari 2600",
    city: "Sunnyvale",
    foundedYear: 1977,
    month: 10,
    day: 14,
    tagline: "The home video game console that brought the arcade into living rooms — shipped by Atari out of Sunnyvale in the fall of 1977.",
    anniversaryNote: "In the fall of 1977 — the exact ship date is lost to history, somewhere between August and October — Atari launched the Atari 2600 Video Computer System from its Sunnyvale headquarters. At $199, it put a programmable game console in millions of homes and created the modern video game industry. Nolan Bushnell's Sunnyvale company had already sparked the arcade era with Pong in 1972 — the 2600 finished the job. Every console from NES to PlayStation to Xbox traces its lineage to this Sunnyvale box.",
    url: "https://en.wikipedia.org/wiki/Atari_2600",
    defunct: true,
  },
  {
    id: "atari-founding",
    company: "Atari",
    city: "Sunnyvale",
    foundedYear: 1972,
    month: 6,
    day: 27,
    tagline: "The company that invented the video game industry — founded in Sunnyvale by Nolan Bushnell and Ted Dabney on June 27, 1972.",
    anniversaryNote: "Atari was founded June 27, 1972 in Sunnyvale by Nolan Bushnell and Ted Dabney. Their first product, Pong — a coin-operated arcade cabinet — launched the entire video game industry from a Sunnyvale warehouse. Within a few years, Atari was the fastest-growing company in American history. Before Nintendo, before Sony, before Xbox: it all started here.",
    url: "https://en.wikipedia.org/wiki/Atari",
    defunct: true,
  },
  {
    id: "palm-computing",
    company: "Palm Computing",
    city: "Santa Clara",
    foundedYear: 1992,
    month: 1,
    day: 14,
    tagline: "Creator of the Palm Pilot, the device that made the personal digital assistant mainstream — founded in Santa Clara in 1992.",
    anniversaryNote: "Palm Computing was founded in January 1992 in Santa Clara by Jeff Hawkins and Donna Dubinsky. Their Palm Pilot, launched in 1996, was the first PDA most people actually used — a million sold in the first 18 months. Before the iPhone, before Android, before smartwatches: the Palm Pilot was Silicon Valley's first great attempt to put a computer in everyone's pocket.",
    url: "https://en.wikipedia.org/wiki/Palm,_Inc.",
    defunct: true,
  },
  {
    id: "netscape-ipo",
    company: "Netscape",
    city: "Mountain View",
    foundedYear: 1995,
    month: 8,
    day: 9,
    tagline: "The web browser that opened the internet to the world — and the IPO that ignited the dot-com era, from Mountain View.",
    anniversaryNote: "On August 9, 1995, Netscape went public — and changed everything. The stock was priced at $28, refused to open for hours because demand was too great, and finally traded at $71, closing at $58. It was 16 months old and had never turned a profit. Netscape's IPO told the world that internet companies could be worth billions, igniting the dot-com boom. The browser, the company, and the moment were all born in Mountain View.",
    url: "https://en.wikipedia.org/wiki/Netscape",
    defunct: true,
  },
  {
    id: "intel-pentium",
    company: "Intel Pentium",
    city: "Santa Clara",
    foundedYear: 1993,
    month: 3,
    day: 22,
    tagline: "Intel's Pentium chip, launched March 22, 1993 from Santa Clara — the processor that powered a decade of PCs and defined the computing era.",
    anniversaryNote: "On March 22, 1993, Intel shipped the Pentium — the first Intel chip called a name instead of a number, because a 1991 court ruling had held that '386' was too generic to trademark. Designed at Intel's Santa Clara campus, it ran at 60 and 66 MHz and was five times faster than the 486 it replaced. The Pentium became the defining chip of the 1990s: millions of families bought their first PC because it said 'Intel Inside.' Every spreadsheet, first email, and early website for a generation ran on a Pentium. The chip that put computing in the mainstream came from Santa Clara.",
    url: "https://en.wikipedia.org/wiki/Pentium_(original)",
    defunct: false,
  },
  {
    id: "mac-introduction",
    company: "Apple Macintosh",
    city: "Cupertino",
    foundedYear: 1984,
    month: 1,
    day: 24,
    tagline: "The original Macintosh — introduced January 24, 1984 at De Anza College in Cupertino, changing personal computing forever.",
    anniversaryNote: "On January 24, 1984, Steve Jobs walked onto the stage at De Anza College in Cupertino, reached into a canvas bag, and pulled out the Macintosh. The computer introduced itself: 'Hello.' It was the first mass-market personal computer with a graphical user interface and mouse. No command lines. No manual. Just point and click. The 1984 Super Bowl ad had run two days earlier. In one afternoon in Cupertino, Jobs showed the world what personal computing could be — and every computer made since has been chasing that vision.",
    url: "https://en.wikipedia.org/wiki/Macintosh_128K",
    defunct: false,
  },
  {
    id: "fairchild-semiconductor",
    company: "Fairchild Semiconductor",
    city: "Palo Alto",
    foundedYear: 1957,
    month: 9,
    day: 18,
    tagline: "Eight scientists and engineers left Shockley Semiconductor to start the Palo Alto chipmaker that built the first planar integrated circuit.",
    // Shockley's notebook and the signed dollar bill are dated separately.
    // https://archive.computerhistory.org/resources/access/text/2012/10/102746515-05-01-acc.pdf#page=126
    // Computer History Museum chronology and Jay Last's oral history:
    // https://www.computerhistory.org/siliconengine/first-planar-integrated-circuit-is-fabricated/
    // https://www.semi.org/en/Oral-History-Interview-Jay-Last
    // Endeavor Insight's 2014 study traces companies through multiple generations.
    // https://endeavor.org/wp-content/uploads/2022/04/How-Did-Silicon-Valley-Become-Silicon-Valley.pdf#page=12
    anniversaryNote: "On September 18, 1957, eight scientists and engineers announced their resignations from Shockley Semiconductor Laboratory in Mountain View. Robert Noyce, Gordon Moore, Jean Hoerni, Jay Last, Victor Grinich, Eugene Kleiner, Sheldon Roberts, and Julius Blank became known as the 'Traitorous Eight.' On September 19, the founders and their bankers signed dollar bills as a symbolic agreement. Bankers Arthur Rock and Alfred Coyle helped arrange funding from Fairchild Camera and Instrument. Jean Hoerni developed the planar manufacturing process, Robert Noyce used it to design a monolithic integrated circuit, and Jay Last's team fabricated Fairchild's first working planar integrated circuit in 1960. Noyce and Moore later co-founded Intel. Eugene Kleiner co-founded Kleiner Perkins. In 2014, Endeavor Insight traced 92 publicly traded Bay Area tech companies to Fairchild's founders and employees. Journalist Don Hoefler popularized the name Silicon Valley in a 1971 series on the region's semiconductor industry.",
    url: "https://computerhistory.org/blog/fairchild-semiconductor-the-60th-anniversary-of-a-silicon-valley-legend/",
    defunct: true,
  },
  {
    id: "ipod",
    company: "Apple iPod",
    city: "Cupertino",
    foundedYear: 2001,
    month: 10,
    day: 23,
    tagline: "Apple's iPod — announced October 23, 2001 in Cupertino, putting 1,000 songs in your pocket and signaling the beginning of the iPhone era.",
    anniversaryNote: "On October 23, 2001, Steve Jobs reached into the pocket of his jeans and pulled out a white rectangle no larger than a deck of cards. '1,000 songs in your pocket,' he said. The iPod was $399 and available in five days. It didn't just replace the Discman — it rewired the music industry. iTunes followed in January 2003; the iTunes Music Store in April 2003. By 2007, Apple had sold 100 million iPods and Jobs was ready to make the next announcement: 'An iPod, a phone, and an internet communicator.' The iPod was the proof of concept for the iPhone, both built from Apple's Cupertino campus.",
    url: "https://en.wikipedia.org/wiki/IPod",
    defunct: true,
  },
  {
    id: "android",
    company: "Android",
    city: "Mountain View",
    foundedYear: 2007,
    month: 11,
    day: 5,
    tagline: "Google's Android OS — announced November 5, 2007 from Mountain View, now running on 3 billion devices worldwide.",
    anniversaryNote: "On November 5, 2007, Google and the Open Handset Alliance announced Android — a free, open-source operating system for mobile phones. Andy Rubin had founded Android Inc. in Palo Alto in 2003, and Google acquired it in 2005 for about $50 million. Two years later, the announcement from Mountain View set off the smartphone revolution on the non-Apple side of the aisle. The first Android phone, the T-Mobile G1 (HTC Dream), shipped October 22, 2008. Today Android runs on more than 3 billion active devices — phones, tablets, TVs, cars, watches. The operating system that runs most of the world's technology was born at Google's Mountain View campus.",
    url: "https://en.wikipedia.org/wiki/Android_(operating_system)",
    defunct: false,
  },
  {
    id: "tesla",
    company: "Tesla",
    city: "Palo Alto",
    foundedYear: 2003,
    month: 7,
    day: 1,
    tagline: "Tesla — incorporated July 1, 2003, with Palo Alto as its long-time engineering home and the company that forced the auto industry into the electric era.",
    anniversaryNote: "Tesla Motors was incorporated July 1, 2003 by Martin Eberhard and Marc Tarpenning, two Silicon Valley engineers who believed electric cars didn't have to be slow or ugly. Elon Musk led the Series A round in 2004 and became chairman. The company's engineering center at 3500 Deer Creek Road in Palo Alto became its beating heart — where the Model S, Model 3, and Autopilot were developed. The Roadster debuted in 2008. The Model S launched in 2012. The Model 3 became the world's best-selling electric car. Tesla didn't just build EVs — it forced every legacy automaker on the planet to go electric. The company that started that transformation called Palo Alto home for nearly two decades.",
    url: "https://en.wikipedia.org/wiki/Tesla,_Inc.",
    defunct: false,
  },
  {
    id: "intel-core2",
    company: "Intel Core 2",
    city: "Santa Clara",
    foundedYear: 2006,
    month: 7,
    day: 27,
    tagline: "Intel's architecture comeback — the Core 2 Duo reclaimed the performance crown for Santa Clara after years of Pentium 4 heat and AMD pressure.",
    anniversaryNote: "On July 27, 2006, Intel launched the Core 2 Duo from Santa Clara — and it was a turning point. The Pentium 4 era had been bruising: the later Prescott-generation chips ran so hot and drew so much power that the design became a cautionary tale in the chip world. AMD's Athlon 64 had beaten Intel on nearly every benchmark for two years. The Core 2 Duo (codenamed 'Conroe') changed all of that in a single day. It beat AMD's best chip by 20–40% in benchmarks and used less power doing it. PC makers raced to design new systems around it; it became one of the best-reviewed chips Intel ever made. The Core 2 line — desktop, laptop, and server variants — restored Intel's dominance and laid the architectural groundwork for every Intel chip through 2015. It was Silicon Valley's most dramatic corporate comeback in the chip wars.",
    url: "https://en.wikipedia.org/wiki/Intel_Core_2",
    defunct: false,
  },
  {
    id: "apple-think-different",
    company: "Apple 'Think Different'",
    city: "Cupertino",
    foundedYear: 1997,
    month: 9,
    day: 28,
    tagline: "The ad campaign that announced Apple's return from the brink — 'Think Different' launched September 28, 1997, one year before Apple's comeback was complete.",
    anniversaryNote: "On September 28, 1997, Apple aired 'Think Different' during the Emmy Awards — the most important advertisement in Silicon Valley history. Steve Jobs had returned to Cupertino three months earlier to find a company that had lost $1 billion in a single year, was by his own account about 90 days from insolvency, and whose stock had fallen 80% from its peak. The spot showed no products. No prices. Just black-and-white photos of Einstein, Gandhi, Picasso, Amelia Earhart, Muhammad Ali, and Martin Luther King Jr., over a voiceover: 'Here's to the crazy ones.' The campaign — created with TBWA\\Chiat\\Day — was a declaration that Apple still stood for something. Within a year the iMac launched in translucent Bondi blue, and Apple closed fiscal 1998 with a $309 million profit — its first in years. The iPod was still three years out. By 2012, Apple was the most valuable company on Earth. It started with a 60-second commercial on a September Sunday in Cupertino.",
    url: "https://en.wikipedia.org/wiki/Think_different",
    defunct: false,
  },
  {
    id: "apple-ipo",
    company: "Apple IPO",
    city: "Cupertino",
    foundedYear: 1980,
    month: 12,
    day: 12,
    tagline: "Apple Computer went public December 12, 1980 — the largest IPO since Ford Motor Company, making Silicon Valley's garage mythology into Wall Street reality.",
    anniversaryNote: "On December 12, 1980, Apple Computer sold 4.6 million shares at $22 each on the NASDAQ — and the modern Silicon Valley IPO was born. The offering raised $100 million and valued Apple at $1.79 billion, the largest American IPO since Ford Motor Company went public in 1956. Some 300 Apple employees became instant millionaires. Steve Jobs, 25 years old, saw his stake valued at over $200 million. The frenzy that followed — oversubscribed by 30x — established a template that every South Bay startup since has chased: build something people love, take it public, change the world. The garage in Cupertino had become a Wall Street event. Every VC, every engineer, every founder who's ever dreamed of an IPO has been chasing the December morning when Apple proved it could be done.",
    url: "https://en.wikipedia.org/wiki/Apple_Inc.",
    defunct: false,
  },
  {
    id: "intel-8086",
    company: "Intel 8086",
    city: "Santa Clara",
    foundedYear: 1978,
    month: 6,
    day: 8,
    tagline: "The processor that built the PC era — Intel's 8086, launched June 8, 1978, created the x86 architecture that still runs almost every Windows PC and server on Earth.",
    anniversaryNote: "On June 8, 1978, Intel introduced the 8086 processor from its Santa Clara facility — and unknowingly defined the next half-century of computing. The 8086 was a 16-bit chip that could address 1 MB of memory, extraordinary for its time. Three years later, IBM chose Intel's compatible 8088 for its first personal computer, locking the PC industry into the x86 instruction set. That decision cascaded through history: the Intel 286, 386, 486, Pentium, Core i9, and every AMD Ryzen and EPYC chip today all trace their lineage back to Santa Clara, 1978. Even Apple's transition from PowerPC to Intel (2006) and now to Apple Silicon (2020) is part of the x86 story — ARM ate x86's lunch only because x86 spent 40 years eating everyone else's. No single chip architecture has ever touched more human lives.",
    url: "https://en.wikipedia.org/wiki/Intel_8086",
    defunct: false,
  },
  {
    id: "palmpilot-launch",
    company: "PalmPilot",
    city: "Santa Clara",
    foundedYear: 1996,
    month: 3,
    day: 10,
    tagline: "The PDA that put a computer in your pocket — the PalmPilot 1000 and 5000 shipped March 10, 1996, a year before the smartphone era anyone imagined.",
    anniversaryNote: "On March 10, 1996, US Robotics shipped the PalmPilot 1000 and 5000 — the first PDAs that people actually carried everywhere. Jeff Hawkins and Donna Dubinsky's Santa Clara company (Palm Computing, acquired by US Robotics in 1995) had built the device Hawkins famously prototyped by carrying a block of wood the size of a shirt pocket. The PalmPilot sold a million units in its first 18 months. Before the BlackBerry, before the iPhone, before Android: the Palm Pilot was Silicon Valley's proof that a computer could fit in your hand. Every smartphone you use today owes something to what shipped from Santa Clara in March 1996.",
    url: "https://en.wikipedia.org/wiki/PalmPilot",
    defunct: true,
  },
  {
    id: "hp35-calculator",
    company: "Hewlett-Packard",
    city: "Palo Alto",
    foundedYear: 1972,
    month: 2,
    day: 1,
    tagline: "HP announced the HP-35 on February 1, 1972 — the world's first scientific pocket calculator, made in Palo Alto, that made the slide rule obsolete overnight.",
    anniversaryNote: "On February 1, 1972, Hewlett-Packard announced the HP-35 scientific pocket calculator, priced at $395. It was the first pocket calculator capable of trigonometric and logarithmic functions — everything engineers had needed a slide rule for. Bill Hewlett challenged his engineers to build it ('make the shirt-pocket calculator'), and they did, from HP's Palo Alto campus. Within two years, the slide rule industry had essentially ceased to exist. The HP-35 was named for its 35 keys; it weighed 9 ounces and could fit in a shirt pocket. Every scientific calculator, graphing calculator, and engineering tool today descends from what HP built in Palo Alto in 1972.",
    url: "https://en.wikipedia.org/wiki/HP-35",
    defunct: false,
  },
  {
    id: "app-store-launch",
    company: "Apple",
    city: "Cupertino",
    foundedYear: 2008,
    month: 7,
    day: 10,
    tagline: "Apple opened the App Store on July 10, 2008 — the Cupertino-built marketplace that turned every iPhone into a platform and minted thousands of new tech companies.",
    anniversaryNote: "On July 10, 2008, Apple launched the App Store alongside iPhone OS 2.0 with about 500 apps — and over its first weekend, more than 10 million apps had been downloaded. Steve Jobs had been skeptical at first; the original iPhone shipped with no third-party apps. But developers pushed, Phil Schiller championed the idea, and Cupertino relented. The App Store changed what software distribution meant: no retail shelf space, no publisher gatekeeping, just a developer account and a good idea. The first week saw apps like AIM, Loopt, and dozens of games. By 2024, the App Store had paid out over $320 billion to developers worldwide. The app economy — which now employs millions of people — was born from a decision made on Apple's Infinite Loop campus in Cupertino.",
    url: "https://en.wikipedia.org/wiki/App_Store_(Apple)",
    defunct: false,
  },
  {
    id: "google-ipo",
    company: "Google",
    city: "Mountain View",
    foundedYear: 2004,
    month: 8,
    day: 19,
    tagline: "Google went public August 19, 2004 at $85 a share — the Mountain View search engine that became one of the most valuable companies in history.",
    anniversaryNote: "On August 19, 2004, Google held its IPO on NASDAQ at $85 per share, valuing the company at $23 billion. Larry Page and Sergey Brin had founded the company six years earlier in a Menlo Park garage, moved to Mountain View, and turned a PhD research project into the world's dominant search engine. The IPO made Google's founders and early employees instantly wealthy — and funded the infrastructure that would soon include Gmail, Google Maps, YouTube, and Android. At the time, $85 seemed like a lot. Two splits later — 2-for-1 in April 2014, which created the non-voting Class C shares, and 20-for-1 in July 2022 — that one IPO share has become 40. Google now sits under Alphabet, still headquartered in Mountain View, with more than 180,000 employees — and it all started with two Stanford grad students arguing about how to rank web pages.",
    url: "https://en.wikipedia.org/wiki/History_of_Google",
    defunct: false,
  },
  {
    id: "apple-acquires-next",
    company: "Apple",
    city: "Cupertino",
    foundedYear: 1996,
    month: 12,
    day: 20,
    tagline: "Apple acquired NeXT for $429 million on December 20, 1996 — bringing Steve Jobs back to Cupertino and setting the stage for the iMac, iPod, iPhone, and everything that followed.",
    anniversaryNote: "On December 20, 1996, Apple Computer announced it would acquire NeXT Software for $429 million in cash and stock. The deal brought Steve Jobs back to Cupertino after 11 years away — he had been forced out of Apple in 1985. NeXT's operating system became the foundation of macOS and iOS; every iPhone and Mac today runs software descended from what Jobs built in Redwood City after leaving Apple. By Jobs's own later account, Apple came within about 90 days of insolvency in the year that followed. Jobs returned as an advisor, then interim CEO, then CEO. Within 18 months he had launched the iMac. Within five years, the iPod. The $429 million Apple paid for NeXT is one of the greatest bargains in business history — it didn't just save a company, it set the stage for Apple becoming the first American company worth $1 trillion.",
    url: "https://en.wikipedia.org/wiki/NeXT",
    defunct: false,
  },
  {
    id: "iphone-announcement",
    company: "Apple",
    city: "Cupertino",
    foundedYear: 2007,
    month: 1,
    day: 9,
    tagline: "Apple introduced the original iPhone on January 9, 2007 — the Cupertino product that redefined what a phone could be and launched the smartphone era.",
    anniversaryNote: "On January 9, 2007, Steve Jobs took the stage at Macworld Expo in San Francisco and announced the original iPhone. 'Every once in a while, a revolutionary product comes along that changes everything,' he said — and this was one. The iPhone combined a phone, an iPod, and an internet communicator into a single glass touchscreen, with no hardware keyboard. The audience gasped when Jobs scrolled through music with a flick of his finger. RIM, Nokia, and Motorola had dismissed touch-only smartphones as impractical. Two years later, the App Store launched. By 2017, Apple had sold over 1.2 billion iPhones. The device that rewired personal communication, disrupted entire industries, and made Cupertino a household name around the world was designed — start to finish — on Apple's campus in Cupertino.",
    url: "https://en.wikipedia.org/wiki/IPhone_(1st_generation)",
    defunct: false,
  },
  {
    id: "apple-retail",
    company: "Apple",
    city: "Cupertino",
    foundedYear: 2001,
    month: 5,
    day: 19,
    tagline: "Apple opened its first retail stores on May 19, 2001 — a Cupertino bet that tech could be sold face-to-face, and it became the highest-revenue retail concept per square foot in history.",
    anniversaryNote: "On May 19, 2001, Apple opened its first two retail stores — at Tysons Corner Center in Virginia and Glendale Galleria in California — a move industry analysts widely predicted would fail. Business Week ran the headline: 'Sorry Steve: Here's Why Apple Stores Won't Work.' Ron Johnson, recruited by Jobs from Target, designed every detail: the open wooden tables, the hands-on demo stations, the Genius Bar. The first weekend brought $1 million in sales. By 2012, Apple's retail stores were generating more revenue per square foot than any retailer in history — more than Tiffany & Co., more than Best Buy. The stores didn't just sell computers; they made technology feel welcoming and human. Every decision behind the Apple Store concept was made on Apple's campus in Cupertino.",
    url: "https://en.wikipedia.org/wiki/Apple_Store",
    defunct: false,
  },
  {
    id: "oracle",
    company: "Oracle",
    city: "Santa Clara",
    foundedYear: 1977,
    month: 6,
    day: 16,
    tagline: "Santa Clara startup that built the first commercial SQL database — the software the modern internet runs its data on.",
    anniversaryNote: "Oracle was founded June 16, 1977, in Santa Clara as Software Development Laboratories by Larry Ellison, Bob Miner, and Ed Oates — three former Ampex engineers who pooled $2,000 in starting capital. Their bet was on a then-obscure IBM research paper describing the relational database; in 1979 they shipped the first commercial SQL relational database management system, beating IBM itself to market. The company renamed itself Oracle in 1982 and grew into one of the world's largest software makers, the backbone for storing and querying business data everywhere from banks to airlines.",
    url: "https://en.wikipedia.org/wiki/Oracle_Corporation",
  },
  {
    id: "iphone-on-sale",
    company: "Apple",
    city: "Cupertino",
    foundedYear: 2007,
    month: 6,
    day: 29,
    tagline: "The original iPhone went on sale June 29, 2007 — the Cupertino product that turned a Macworld demo into the device the world carries in its pocket.",
    anniversaryNote: "On June 29, 2007, the original iPhone went on sale at 6 p.m. local time, almost six months after Steve Jobs first showed it off at Macworld. Lines wrapped around Apple and AT&T stores for days beforehand — the most anticipated gadget launch the industry had ever seen. It shipped in two models, a 4GB at $499 and an 8GB at $599, both tied to a two-year AT&T contract, and Apple reported selling 270,000 units in the first 30 hours. There was no App Store yet, no copy-and-paste, no 3G — and it still rewrote the rules: a full-screen multi-touch phone with a real web browser at a moment when rivals were still selling keyboards and styluses. The hardware, the software, and the launch were all designed on Apple's campus in Cupertino, and within a decade the iPhone had become the best-selling consumer electronics product in history.",
    url: "https://en.wikipedia.org/wiki/IPhone_(1st_generation)",
    defunct: false,
  },
];

// ---------------------------------------------------------------------------
// Annual Tech Conferences — major South Bay and nearby events
// typicalMonth: the month they usually occur (1-12)
// typicalDay / typicalEndDay: approximate days if known
// ---------------------------------------------------------------------------

export interface TechConference {
  id: string;
  name: string;
  organizer: string;
  venue: string;
  city: string;
  typicalMonth: number;
  typicalDay?: number;
  typicalEndMonth?: number; // for conferences that span months (e.g. Apr 27 – May 1)
  typicalEndDay?: number;
  description: string;
  url: string;
  scale: "global" | "regional";
  applicationDeadline?: string; // ISO date string, e.g. "2026-04-26"
}

export const TECH_CONFERENCES: TechConference[] = [
  {
    id: "nvidia-gtc",
    name: "NVIDIA GTC",
    organizer: "NVIDIA",
    venue: "San José Convention Center",
    city: "San José",
    typicalMonth: 3,
    // 2026 ran Mar 16–19 (announced at the Oct 2025 keynote); 2025 was Mar 17–21.
    // Keep typical timing pinned to the most recent actual run.
    typicalDay: 16,
    typicalEndDay: 19,
    description: "The premier AI and accelerated computing conference — 300+ sessions, 1,000+ speakers. Jensen Huang's keynotes have become unmissable Silicon Valley events. Held annually at the San José Convention Center.",
    url: "https://www.nvidia.com/gtc/",
    scale: "global",
  },
  {
    id: "startup-grind",
    name: "Startup Grind Global",
    organizer: "Startup Grind",
    venue: "Fox Theatre",
    city: "Redwood City",
    typicalMonth: 4,
    typicalDay: 28,
    typicalEndDay: 29,
    description: "World's largest startup conference — 5,000+ founders, investors, and operators from 125+ countries. Held in Redwood City, minutes from Sand Hill Road and the heart of Silicon Valley's VC ecosystem.",
    url: "https://www.startupgrind.com/conference/",
    scale: "global",
  },
  {
    id: "rsa-conference",
    name: "RSA Conference",
    organizer: "RSA Security",
    venue: "Moscone Center",
    city: "San Francisco",
    typicalMonth: 4,
    typicalDay: 27,
    typicalEndMonth: 5,
    typicalEndDay: 1,
    description: "The world's leading cybersecurity event — 40,000+ attendees. Security is one of the South Bay's fastest-growing tech sectors; RSAC is where the industry sets the agenda for the year.",
    url: "https://www.rsaconference.com/",
    scale: "global",
  },
  {
    id: "google-io",
    name: "Google I/O",
    organizer: "Google",
    venue: "Shoreline Amphitheatre",
    city: "Mountain View",
    typicalMonth: 5,
    description: "Google's annual developer conference at Shoreline Amphitheatre, right next to the Googleplex. Keynotes stream free online. A Mountain View landmark event every May — and one of the most-watched tech announcements of the year.",
    url: "https://io.google",
    scale: "global",
  },
  {
    id: "apple-wwdc",
    name: "Apple WWDC",
    organizer: "Apple",
    venue: "Apple Park",
    city: "Cupertino",
    typicalMonth: 6,
    typicalDay: 8,
    typicalEndDay: 12,
    description: "Apple's Worldwide Developers Conference. The Monday keynote (10 a.m. PT) and the week's sessions stream free online; Apple hosts select developers for in-person labs at Apple Park. The defining Cupertino tech event of the year.",
    url: "https://developer.apple.com/wwdc/",
    scale: "global",
  },
  {
    id: "startup-world-cup-sv",
    name: "Startup World Cup Silicon Valley",
    organizer: "Pegasus Tech Ventures",
    venue: "Computer History Museum",
    city: "Mountain View",
    typicalMonth: 5,
    typicalDay: 7,
    description: "Silicon Valley's regional qualifier for the Startup World Cup — top 15 selected startups pitch live before leading investors and executives at the Computer History Museum. The winner advances to the Grand Finale in San Francisco each fall, where 100+ regional champions compete for a $1M investment prize.",
    url: "https://www.startupworldcup.io/silicon-valley-regional",
    scale: "regional",
    // 2026 event passed (May 7); next occurrence rolls to May 2027. The prior
    // applicationDeadline ("2026-04-26") is a year in the past and can never
    // re-fire correctly — re-add a deadline once the 2027 apply-by date is known.
  },
  {
    id: "dreamforce",
    name: "Dreamforce",
    organizer: "Salesforce",
    venue: "Moscone Center",
    city: "San Francisco",
    typicalMonth: 9,
    typicalDay: 15,
    typicalEndDay: 17,
    description: "Salesforce's flagship conference brings 1,600+ sessions to Moscone Center over three days. Keynotes stream on Salesforce+, covering the company's product launches, customer case studies, and developer training.",
    url: "https://www.salesforce.com/dreamforce/",
    scale: "global",
  },
  {
    id: "ocp-global-summit",
    name: "OCP Global Summit",
    organizer: "Open Compute Project",
    venue: "San José Convention Center",
    city: "San José",
    typicalMonth: 10,
    typicalDay: 12,
    typicalEndDay: 15,
    description: "The Open Compute Project's four-day annual gathering at the San José Convention Center, where its community presents open hardware and software work spanning racks, cooling, interconnects, and AI data centers. It is one of the largest events the building hosts — 10,835 people came in 2025 — and 2026 is the last San José edition: OCP has said the summit moves to Moscone Center in San Francisco starting in 2027. The 2026 summit (Oct 12–15) sold out, and OCP is not offering onsite registration.",
    // The old /summit/global-summit landing page 404s; the dated event page is
    // OCP's current canonical summit page (dates, sold-out notice, 2027 move).
    url: "https://www.opencompute.org/events/ocp-summit/2026-ocp-global-summit/",
    scale: "global",
  },
  {
    id: "techcrunch-disrupt",
    name: "TechCrunch Disrupt",
    organizer: "TechCrunch",
    venue: "Moscone West",
    city: "San Francisco",
    typicalMonth: 10,
    typicalDay: 13,
    typicalEndDay: 15,
    description: "Startup Battlefield 200, 200+ sessions, 250+ tech leaders, and 10,000+ founders, investors, and operators at Moscone West. The three-day program covers startup building, fundraising, AI, infrastructure, and emerging technology.",
    url: "https://techcrunch.com/events/techcrunch-disrupt/",
    scale: "global",
  },
  {
    id: "hot-chips",
    name: "Hot Chips",
    organizer: "IEEE",
    venue: "Stanford Memorial Auditorium",
    city: "Palo Alto",
    typicalMonth: 8,
    typicalDay: 23,
    typicalEndDay: 25,
    description: "The semiconductor industry's leading conference on high-performance chips since 1989 — where companies first unveil the architectures behind new processors, GPUs, and AI accelerators. Held each August at Stanford, it's a must-watch for the South Bay's deep bench of chip designers.",
    url: "https://hotchips.org/",
    scale: "global",
  },
];
