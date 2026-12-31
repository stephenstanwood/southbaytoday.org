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

// Pass the number of local jobs to localJobs. Rank and sum the source counts
// before rounding to hundreds for display. Mixed precision once ranked
// 11,419 jobs (11K) below 11,100 (11.1K).
function localJobs(sccEmployees: number) {
  return { sccEmployees, sccEmployeesK: Math.round(sccEmployees / 100) / 10 };
}

type LocalJobsEstimate = ReturnType<typeof localJobs>;

export interface TechCompany extends Partial<LocalJobsEstimate> {
  id: string;
  name: string;
  chartName: string; // shorter name for chart axis
  ticker?: string;
  city: string;
  category: TechCategory;
  // Show the geographic scope next to the figure when the source counts a
  // single city or when the scope needs to be distinguished from the HQ city.
  jobsEstimateScope?: string;
  // Cite dated evidence for local jobs, layoff notices, or a company update.
  workforceNote: string;
  // Cite the dated source for financial claims. Keep orders, backlog and
  // revenue distinct, and name customers only when the source ties them to the claim.
  highlights: string[];
  description: string;
  color: string; // brand-adjacent color for charts
  careersUrl?: string;
}

export type TechCompanyWithJobsEstimate = TechCompany & LocalJobsEstimate;

// Cite the period and geography of each source passed to localJobs.
// Omit the estimate when only global headcount is available.
// Local layoff figures refer to positions in California EDD WARN notices.
// Cite the effective dates so readers can distinguish past and scheduled cuts.
// A notice identifies affected positions at a site. Keep worldwide projections
// separate from notices and confirmed job losses.
// https://edd.ca.gov/en/jobs_and_training/layoff_services_warn/
export const TECH_COMPANIES: TechCompany[] = [
  {
    id: "google",
    name: "Google",
    chartName: "Google",
    ticker: "GOOGL",
    city: "Mountain View",
    category: "cloud",
    // Mountain View's FY 2025–26 financial report, Schedule 14, p. 193, lists
    // 23,401 employees. Sunnyvale's December 2025 employer list gives 14,498.
    // https://cities-index.com/mountain_view/2026-12-15-city-council/attachment-att-2-acfr-independent-auditors-reports-33243.html
    // https://www.sunnyvale.ca.gov/business-and-development/economic-development/community-and-business-profiles
    ...localJobs(23_401 + 14_498),
    workforceNote: "Mountain View estimated 23,401 Google jobs in FY 2025–26. Sunnyvale listed 14,498 in December 2025. WARN notices cover 127 Sunnyvale positions effective November 2025 and March–April 2026.",
    highlights: [
      "Gemini AI powers features in Google Search, Google Cloud, and Android",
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
    ...localJobs(10_936),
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
    ...localJobs(7_001),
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
    // The state's report through December 14, 2026 adds two November 17 notices:
    // 121 at 170 West Tasman Drive, San José, and 61 at 560 McCarthy Blvd., Milpitas.
    // https://edd.ca.gov/siteassets/files/jobs_and_training/warn/warn_report1.xlsx
    ...localJobs(7_500 + 3_600),
    workforceNote: "San José listed 7,500 Cisco jobs for FY 2025. Milpitas carried forward 3,600 in its FY 2025 report. WARN notices cover 547 positions in those cities effective October 2025 and July 2026, and 182 more scheduled for Jan. 19, 2027.",
    highlights: [
      "Splunk acquisition ($28B) transforms Cisco into a major security + observability platform",
      // Cisco gave an upper bound. The June 16 WARN notice above lists the local count.
      // https://blogs.cisco.com/news/our-path-forward
      // https://www.sec.gov/Archives/edgar/data/858877/000085887726000132/csco-20260725.htm
      "In May 2026, Cisco announced plans to cut fewer than 4,000 jobs worldwide to shift spending toward chips, optics, security and AI. Its layoff notice for July 13 covered 236 positions at its San José headquarters.",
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
    // Caltrain's December 14 board packet gives the FY 2025 county estimate.
    // Sunnyvale's employer list separates Meta Platforms and Facebook.
    // https://www.caltrain.com/media/38235/download#page=120
    ...localJobs(3_966),
    jobsEstimateScope: "Santa Clara County",
    // The three notices at 1180 Discovery Way cover 52, 74 and 313 positions.
    // The state report identifies the worksite but gives no team breakdown.
    // https://edd.ca.gov/siteassets/files/jobs_and_training/warn/warn-report-for-7-1-25-to-6-30-26.pdf
    workforceNote: "Caltrain's financial report estimates 3,966 Meta jobs in Santa Clara County for FY 2025. WARN notices cover 439 Sunnyvale positions effective March–July 2026.",
    highlights: [
      // https://github.com/meta-llama/llama-models/blob/main/models/llama4/LICENSE
      "Meta released the model weights for Llama 4 Scout and Maverick under its community license.",
      // Meta's May 12 update names the apps and glasses in the rollout.
      // https://about.fb.com/news/2026/04/introducing-muse-spark-meta-superintelligence-labs/
      "In May 2026, Meta began rolling out its Muse Spark AI model across Facebook, Instagram, WhatsApp and Ray-Ban Meta glasses.",
    ],
    description:
      "Social media, VR/AR, and AI. Menlo Park HQ just over the county line.",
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
    ...localJobs(2_500),
    jobsEstimateScope: "Santa Clara only",
    workforceNote: "Santa Clara’s draft FY 2025–26 financial report estimates 2,500 NVIDIA jobs in the city.",
    highlights: [
      // The FY 2026 shareholder letter gives cumulative revenue for 2025–27.
      // https://s201.q4cdn.com/141608511/files/doc_financials/2026/ar/2026-Annual-Report-Web.pdf?pubDate=20260926#page=13
      // https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-third-quarter-fiscal-2027
      "In its 2026 annual report, NVIDIA projected more than $1 trillion in combined Blackwell and Rubin revenue from 2025 through 2027. By November 2026, Google Cloud and Microsoft Azure were running Vera Rubin systems.",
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
    ...localJobs(2_604),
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
    ...localJobs(2_748),
    jobsEstimateScope: "San José only",
    workforceNote: "San José listed 2,748 PayPal employees for FY 2025. A WARN notice covers 251 positions at the San José headquarters effective Oct. 30, 2026.",
    highlights: [
      // Q4 2025 earnings call, pp. 4 and 11. The 1% measures payment volume.
      // https://s205.q4cdn.com/875401827/files/doc_financials/2025/q4/PayPal-4Q-25-Earnings-Transcript.pdf
      // https://investor.pypl.com/news-and-events/news-details/2026/PayPal-Appoints-Enrique-Lores-as-Chief-Executive-Officer-and-David-W--Dorman-as-Independent-Board-Chair/default.aspx
      "Enrique Lores succeeded Alex Chriss as CEO on March 1, 2026. PayPal reported that payment volume through its branded online checkout grew 1% in the fourth quarter of 2025 after adjusting for currency changes.",
      // https://investor.pypl.com/news-and-events/news-details/2026/PayPal-Announces-Strategic-Reorganization-to-Accelerate-Growth/default.aspx
      "In April 2026, PayPal announced a plan to organize the company into three businesses, grouping Venmo with consumer financial services.",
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
    // City figures are from different years: Santa Clara's draft FY 2025–26
    // financial report (Table 18, p. 230) counts 3,000, and San José's capital
    // budget (p. 38) cites its April 2024 estimate of 1,777 for AMD (formerly Xilinx).
    // https://santaclara.legistar.com/View.ashx?GUID=0924F60F-11FB-4B12-93D6-75409FC8FC52&ID=16166429&M=F
    // https://www.sanjoseca.gov/home/showpublisheddocument/120890/638812607480530000
    ...localJobs(3_000 + 1_777),
    workforceNote: "Santa Clara's draft FY 2025–26 report lists 3,000 AMD employees. San José separately estimated about 1,800 in 2024. MI350 GPUs and multi-year OpenAI and Meta deals drive data center growth.",
    highlights: [
      "MI355X AI GPU competes head-to-head with NVIDIA's Blackwell B200; the MI400 series ramps in 2026",
      // AMD lists providers that offer EPYC instances without reporting market share by provider.
      // https://www.amd.com/en/products/processors/server/epyc.html
      "AWS, Microsoft Azure and Google Cloud offer virtual machines powered by AMD EPYC server processors.",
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
    workforceNote: "ServiceNow’s layoff notices for Lawson Lane list 208 positions effective in August and September 2026, two on Dec. 14, 2026, and 37 on Jan. 4, 2027.",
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
    // Mountain View's FY 2025–26 financial report, Schedule 14, p. 193, lists
    // 2,492 employees. Sunnyvale's December 2025 employer list gives 716.
    // https://cities-index.com/mountain_view/2026-12-15-city-council/attachment-att-2-acfr-independent-auditors-reports-33243.html
    // https://www.sunnyvale.ca.gov/business-and-development/economic-development/community-and-business-profiles
    // The state's report through December 14, 2026 adds two November 19 notices:
    // 41 at 700 E. Middlefield Road, Mountain View, and 19 at 1000 W. Maude
    // Avenue, Sunnyvale. It gives July 12, 2027 as the effective date for both.
    // A third notice, for 10 San Francisco positions, is outside the county.
    // https://edd.ca.gov/siteassets/files/jobs_and_training/warn/warn_report1.xlsx
    ...localJobs(2_492 + 716),
    workforceNote: "Mountain View estimated 2,492 LinkedIn jobs in FY 2025–26. Sunnyvale listed 716 in December 2025. WARN notices cover 477 local positions effective July 13, 2026, and 60 more scheduled for July 12, 2027.",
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
    ...localJobs(587),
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
    ...localJobs(2_221),
    jobsEstimateScope: "San José only",
    workforceNote: "San José listed 2,221 Western Digital employees for FY 2025. WARN notices cover 134 Great Oaks Parkway positions effective January 2026.",
    highlights: [
      "Sandisk spin-off completed February 2025 — WD now a focused hard drive company",
      "Hard drive demand rising again with AI data center storage needs driving enterprise sales",
    ],
    description:
      "Data storage hardware. Split off Sandisk to focus on the hard drive business.",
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
    // The two Hamilton Avenue notices took effect on Feb. 25 and Oct. 21.
    // https://edd.ca.gov/en/jobs_and_training/layoff_services_warn/
    ...localJobs(2_364),
    jobsEstimateScope: "San José only",
    workforceNote: "San José listed 2,364 eBay employees for FY 2025. WARN notices cover 243 San José headquarters positions in February 2026 and 229 more in October.",
    highlights: [
      // The February estimate covered full-time jobs worldwide. The local
      // notices are separate evidence. The July payment includes a preliminary adjustment.
      // https://techcrunch.com/2026/02/26/ebay-to-lay-off-800-staff/
      // https://investors.ebayinc.com/investor-news/press-release-details/2026/eBay-to-Acquire-Depop-from-Etsy/default.aspx
      // https://www.sec.gov/Archives/edgar/data/1065088/000106508826000212/ebay-20260930.htm
      "In February 2026, eBay announced plans to cut about 800 jobs, roughly 6% of its full-time workforce. That month it agreed to buy Depop for about $1.2 billion. The July 30 payment was $1.4 billion in cash, including a preliminary price adjustment.",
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
    ...localJobs(8_500 + 2_919),
    workforceNote: "Santa Clara's draft FY 2025–26 report lists 8,500 Applied Materials employees. Sunnyvale listed 2,919 in December 2025. October 2025 WARN filings cover 363 county positions effective Dec. 23, 2025.",
    highlights: [
      "Deposition, etch, and inspection equipment used to produce advanced logic and HBM memory",
      // FY 2026 Form 10-K, Item 1. Backlog is reported by segment. The
      // three customer percentages in Note 14 describe revenue only.
      // https://www.sec.gov/Archives/edgar/data/6951/000162828026078645/amat-20261025.htm
      "Applied Materials reported a $16.8 billion backlog for its Semiconductor Systems business as of Oct. 25, 2026.",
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
    ...localJobs(3_073),
    workforceNote: "Caltrain's financing disclosure estimates 3,073 Supermicro jobs in Santa Clara County in 2025.",
    highlights: [
      "Supplier of NVIDIA GPU server systems used for AI training and inference",
      // The 2025 announcement covers overdue filings. The September 2026
      // Form 10-Q, Item 4, still reports a weakness in IT controls.
      // https://ir.supermicro.com/news/news-details/2025/Supermicro-Files-Form-10-K-for-Fiscal-2024-and-Forms-10-Q-for-the-First-and-Second-Quarters-of-Fiscal-2025/default.aspx
      // https://www.sec.gov/Archives/edgar/data/1375365/000137536526000027/smci-20260930.htm
      "Supermicro filed its overdue SEC reports in February 2025. As of Sept. 30, 2026, it still reported a material weakness in how it monitored access to financial systems.",
    ],
    description:
      "AI servers and GPU systems for training, inference, and data-center workloads.",
    color: "#e07b39",
    careersUrl: "https://jobs.supermicro.com/",
  },
];

export const RANKED_TECH_EMPLOYERS = TECH_COMPANIES
  .filter((company): company is TechCompanyWithJobsEstimate =>
    company.sccEmployees !== undefined && company.sccEmployeesK !== undefined)
  .sort((a, b) => b.sccEmployees - a.sccEmployees);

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
  // Cite the current headquarters or identify the local office in the
  // profile. Older funding announcements can predate a move.
  city: string;
  category: TechCategory | "medtech" | "eda";
  stage: "public" | "startup" | "growth";
  tagline: string;
  color: string;
  url: string;
  // Date every headcount and cite the source beside the entry. For an undated
  // company page, give the month checked. Use "~" for estimates or "" if unverified.
  // Name the scope (companywide, full-time, engineering, or explicitly SCC/local).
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
    // FY 2026 Form 10-K, Human Capital.
    // https://www.sec.gov/Archives/edgar/data/1730168/000173016826000094/avgo-20261101.htm
    employeesNote: "~31,000 employees worldwide (Nov 2026)",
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
    // FY 2025 Form 10-K, Human Capital Management. The count covers full-time staff.
    // https://www.sec.gov/Archives/edgar/data/1596532/000159653226000013/anet-20251231.htm
    employeesNote: "~5,115 full-time employees worldwide (Dec 2025)",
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
    // The May 15 closing included 4.5M additional shares at $185 each.
    // https://www.sec.gov/Archives/edgar/data/2021728/000162828026035605/closing8-k.htm
    // https://apnews.com/article/8420bff41dc5aa6e8a3eadfe4d3bb291
    tagline: "Wafer-scale AI processors built on a single chip roughly the size of a dinner plate. Cerebras shares (CBRS) closed about 68% above the offer price on their May 14, 2026 Nasdaq debut. The IPO raised $6.4B before fees, including the extra shares the underwriters bought.",
    color: "#FF4D00",
    url: "https://cerebras.ai",
    // IPO S-1: https://www.sec.gov/Archives/edgar/data/2021728/000162828026025762/cerebras-sx1april2026.htm
    employeesNote: "708 full-time employees globally (Dec 2025)",
  },
  // Groq LLC's July 24 Form D lists its principal office in San José.
  // https://www.sec.gov/Archives/edgar/data/1686725/000168672526000003/xslFormDX01/primary_doc.xml
  // NVIDIA disclosed $13B at closing plus $4B payable within a year for the
  // nonexclusive license. The agreement did not transfer equity or products.
  // https://www.sec.gov/Archives/edgar/data/1045810/000104581026000021/nvda-20260125.htm
  // https://groq.com/newsroom/groq-and-nvidia-enter-non-exclusive-inference-technology-licensing-agreement-to-accelerate-ai-inference-at-global-scale
  // Sachin Gupta identified himself as CEO in his December 2 letter.
  // https://groq.com/blog/letter-from-the-ceo-building-the-new-groq-as-the-fast-ai-cloud
  {
    id: "groq",
    name: "Groq",
    city: "San José",
    category: "cloud",
    stage: "growth",
    tagline: "Groq runs AI models for developers on its cloud platform. In December 2025, NVIDIA agreed to pay $17B for a nonexclusive license to Groq's language processing unit technology. Founder Jonathan Ross and president Sunny Madra joined NVIDIA. Groq remained independent and is now led by CEO Sachin Gupta.",
    color: "#00D4AA",
    url: "https://groq.com",
    employeesNote: "13 data centers across North America, Europe, the Middle East, and Asia-Pacific (Aug 2026)",
  },
  {
    id: "tenstorrent",
    name: "Tenstorrent",
    // The October 2026 financing announcement lists Santa Clara among its offices.
    // https://tenstorrent.com/newsroom/tenstorrent-announces-series-e
    city: "Santa Clara",
    category: "chip",
    stage: "growth",
    tagline: "Led by Jim Keller, Tenstorrent develops AI accelerators and RISC-V CPU cores. It has an office in Santa Clara.",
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
    // Corsair combines chiplets on paired accelerator cards for data center servers.
    // https://www.d-matrix.ai/announcements/d-matrix-unveils-corsair-the-worlds-most-efficient-ai-computing-platform-for-inference-in-datacenters/
    tagline: "d-Matrix makes Corsair accelerator cards that run AI models in data centers. Microsoft’s venture fund, M12, took part in the $275M Series C in November 2025. The round valued d-Matrix at $2B and brought its total funding to $450M.",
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
    // The product page still lists TYL.Mem as planned. https://www.tylsemi.ai/products-solutions/
    tagline: "TYLsemi develops chiplets that connect components and supply power in custom AI chips. It plans a separate line for memory connections. The company came out of stealth in July 2026 with $43M.",
    color: "#7c3aed",
    url: "https://www.tylsemi.ai",
    employeesNote: "Led by former Alphawave and SiFive silicon executives",
  },
  {
    id: "sambanova",
    name: "SambaNova Systems",
    // Both the July round below and the Dec 9 update identify the San José HQ.
    // https://sambanova.ai/press/sambanova-adds-five-leaders-to-executive-team-as-demand-for-performance-inference-surges
    city: "San José",
    category: "chip",
    stage: "growth",
    tagline: "Full-stack AI inference built on its Reconfigurable Dataflow Unit (RDU) chip, paired with a software layer tuned for large models. Co-founded by Stanford CS professors.",
    color: "#E85D04",
    url: "https://sambanova.ai",
    employeesNote: "",
  },
  {
    id: "nile",
    name: "Nile",
    city: "San José",
    category: "network",
    stage: "growth",
    // Nile's 2026 company brief identifies Patel and Chambers as Cisco alumni.
    // https://nilesecure.com/wp-content/uploads/2026/03/Nile-Company-Brief-2-2026.pdf
    tagline: "Nile manages wired networks and Wi-Fi for campuses by subscription. Its co-founders include former Cisco executives Pankaj Patel and John Chambers.",
    color: "#0EA5E9",
    url: "https://www.nilesecure.com",
    // UW–Madison's profile of founder Pankaj Patel, p. 10.
    // https://engineering.wisc.edu/wp-content/uploads/2025/11/ECE-Fall_2025-newsletter.pdf#page=10
    employeesNote: "230+ employees globally (Fall 2025)",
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
    // The June 2025 financing release used Palo Alto. Glean's office list
    // names Mountain View as of Dec 16, 2026, without designating an HQ.
    // https://www.glean.com/about/culture-and-values
    // https://www.glean.com/press/glean-raises-150m-series-f-at-7-2b-valuation-to-accelerate-enterprise-ai-agent-innovation-globally
    // https://www.glean.com/press/glean-surpasses-300m-arr-unrivaled-enterprise-context-fuels-ai-adoption
    city: "Mountain View",
    category: "saas",
    stage: "growth",
    tagline: "Glean has a Mountain View office and builds AI search tools for workplace apps including Slack, Google Drive, GitHub and Salesforce. Its Series F valued the company at $7.2 billion. In May 2026, Glean reported more than $300 million in annual recurring revenue.",
    color: "#7C3AED",
    url: "https://www.glean.com",
    // CEO Arvind Jain, Sep 9, 2026.
    // https://realalpha.app/s/gleans-edge-depends-on-learning-how-enterprise-work-gets/
    employeesNote: "~1,500 employees globally (Sep 2026)",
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
    employeesNote: "",
  },
  {
    id: "cohesity",
    name: "Cohesity",
    // Cohesity's contact page identifies its headquarters at 2625 Augustine Drive.
    // https://www.cohesity.com/contact/
    city: "Santa Clara",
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
    // Sunday's Dec. 3 report distinguishes the laundry trial from research demos.
    // https://www.sunday.ai/blog/beta
    tagline: "Sunday reported on December 3, 2026, that its home robot, Memo, had folded and sorted laundry in 20 homes. The company raised $165M in March at a $1.15B valuation.",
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
    // See the Series C+ announcement below. It gives no annual growth rate.
    tagline: "Axiado makes chips that monitor and secure servers in AI data centers. It raised more than $100M in a Series C+ round in December 2025.",
    color: "#DC2626",
    url: "https://axiado.com",
    employeesNote: "",
  },
  {
    id: "marvell",
    name: "Marvell Technology",
    city: "Santa Clara",
    category: "chip",
    stage: "public",
    // These agreements identify products. Neither reports a share of data centers.
    // https://www.marvell.com/company/newsroom/marvell-expands-strategic-collaboration-aws-enable-accelerated-infrastructure-ai-cloud.html
    // https://investor.marvell.com/sec-filings/all-sec-filings/content/0001193125-26-356217/d412696d8k.htm
    tagline: "Marvell’s supply agreement with Amazon Web Services covers custom AI chips and chips for Ethernet switches. In July 2026, Marvell agreed to develop AI accelerators and network controllers for Google.",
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
    // Lightmatter's ChipCon presentation, slide 2.
    // https://lightmatter.co/wp-content/uploads/2025/08/ChipCon-July25_Sandeep-Sane_July25-Final.pdf#page=2
    employeesNote: "284 employees globally (Jul 2025)",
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
    // https://lambda.com/blog/lambda-raises-over-1.5b-from-twg-global-usit-to-build-superintelligence-cloud-infrastructure
    tagline: "Lambda rents GPU clusters by the hour to AI teams. It raised more than $1.5B in a Series E round in November 2025.",
    color: "#EA580C",
    url: "https://lambda.com",
    employeesNote: "",
  },
  // The June 2025 release used Mountain View. The July 2026 release names
  // Sunnyvale as headquarters and gives the customer count for automakers.
  // The $600M covered both the Series F and the tender offer.
  // https://www.appliedintuition.com/press-releases/applied-intuition-launches-dana
  // https://www.appliedintuition.com/press-releases/series-f
  {
    id: "applied-intuition",
    name: "Applied Intuition",
    city: "Sunnyvale",
    category: "software",
    stage: "growth",
    tagline: "Applied Intuition makes simulation and testing software for autonomous vehicles. The company says it works with 18 of the top 20 automakers worldwide. Its June 2025 Series F and tender offer totaled $600M at a $15B valuation.",
    color: "#0052cc",
    url: "https://appliedintuition.com",
    // https://www.appliedintuition.com/careers counts engineers only.
    employeesNote: "1,000 engineers (Dec 2026)",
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
    // FY 2026 Form 10-K, Human Capital. https://www.sec.gov/Archives/edgar/data/1002047/000119312526259683/ntap-20260424.htm
    employeesNote: "~11,700 employees globally (Apr 2026)",
  },
  {
    id: "sandisk",
    // Sandisk uses this spelling in its separation announcement and SEC filings.
    // https://investor.sandisk.com/news-releases/news-release-details/sandisk-celebrates-nasdaq-listing-after-completing-separation
    name: "Sandisk",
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
    // https://www.trellix.com/assets/other/trellix-2026-corporate-fact-sheet.pdf
    employeesNote: "~3,400 employees globally (2026)",
  },
  {
    id: "lumentum",
    name: "Lumentum",
    city: "San José",
    category: "hardware",
    stage: "public",
    // Marvell signed the merger agreement November 1, 2026. Both companies'
    // stockholders vote February 9, 2027. Recheck this card after the vote.
    // https://investor.marvell.com/sec-filings/all-sec-filings/content/0001104659-26-140110/tm2630233-11_424b3.htm
    tagline: "Lumentum makes VCSEL lasers for 3D sensing and optical transceivers that connect cloud data centers. Spun out of JDSU in 2015, headquartered in San José. In November 2026, Lumentum agreed to be acquired by Marvell in an all-stock deal.",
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
    employeesNote: "",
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
    tagline: "After spinning off Sandisk in February 2025, Western Digital focuses on hard drives and enterprise cloud storage for data centers. Founded in Santa Ana in 1970, it is now headquartered in San José.",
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
    // https://matx.com/research/series_b describes a chip in development.
    tagline: "Former Google hardware engineers founded MatX to build chips for large language models. Its $500M Series B in February 2026 will fund development and manufacturing of MatX One.",
    color: "#7C3AED",
    url: "https://matx.com",
    employeesNote: "",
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
    // https://ayarlabs.com/about
    employeesNote: "200+ employees globally (Dec 2026)",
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
    // FY 2025 Form 10-K. https://www.sec.gov/Archives/edgar/data/1811414/000119312526071556/qs-20251231.htm
    employeesNote: "~700 employees globally (Dec 2025)",
  },
  // Celestial AI was removed 2026-08-07: Marvell completed its $3.25B acquisition
  // on 2026-02-02, so it is no longer an independent company and doesn't belong in
  // a startup/growth showcase (Marvell is already listed here). Its old celestial.ai
  // domain now redirects to marvell.com/ai.html. Marvell kept the Photonic Fabric
  // optical-interconnect line; if that work is worth covering, cover it under Marvell.
  {
    id: "flexiv-robotics",
    name: "Flexiv",
    // Flexiv lists its U.S. business center at 160 E Tasman Drive.
    // https://flexiv.com/about
    city: "San José",
    category: "robotics",
    stage: "growth",
    // https://flexiv.com/history does not disclose a cumulative funding total.
    tagline: "Flexiv makes collaborative robots for assembly, polishing and precision handling.",
    color: "#0EA5E9",
    url: "https://flexiv.com",
    employeesNote: "",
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
    // OpenAI describes its core work as AI research and deployment. https://openai.com/about/
    category: "ai",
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
  // Use the current headquarters city in Santa Clara County for every round.
  // An explicit company HQ statement takes precedence over a local office,
  // conference dateline or mailing address. Recheck earlier rounds after a move.
  // For companies with entities in multiple countries, verify which entity
  // actually raised the round before counting it toward the local total.
  city: string;
  // Use "eda" for software that automates chip design or verification.
  category: TechCategory | "medtech" | "eda";
  // Each entry counts toward the year's round count. A launch that reports
  // only funding to date belongs in the company profile or a later round.
  // Use the stages the company confirms, including in later announcements.
  // For one combined amount, use one entry labeled e.g. "Seed + Series A".
  round: string;
  // Amount raised in the named round. Prefix a published ceiling with "Up to"
  // to show it on the card and exclude it from the annual total raised.
  // Use "Undisclosed" for cumulative funding, offering targets, interim sales,
  // or deals that combine new capital with share resales without a breakdown.
  // Converted SAFEs can include money raised earlier. If the company gives
  // only a total including conversions, use "Undisclosed" for the new money.
  // Keep earlier rounds when a company raises again. Give each distinct
  // financing its own ID. For an extension, count only the increase over
  // the previous series total, even if it was announced in an earlier year.
  amount: string;
  // Funding announcement date, not the coverage or correction date.
  // ISO YYYY-MM-DD; use YYYY-MM-01 when only the month is known.
  date: string;
  // Attribute performance figures and keep their original scope. A companywide
  // rate or fleet count cannot establish results for one customer or order type.
  // Keep the measured outcome and who reported it. Fewer false alarms alone
  // do not establish how much staff time a product saves.
  // For timed benchmarks, distinguish results by the deadline from later work.
  // Name the section tested when a score covers only part of an exam.
  // For medical devices, distinguish intended benefits from measured patient
  // outcomes. A shorter procedure time alone says nothing about survival.
  // Only list backers as participants when the announcement ties them to this round.
  // A signed contract establishes its value. Report revenue only when disclosed.
  tagline: string;
  color: string;
  url: string;
}

export const RECENTLY_FUNDED: RecentlyFunded[] = [
  // Exclude Queue’s $12.6M seed. Its June 30 announcement named Palo Alto,
  // but its October 22 release places the company in Newark (Alameda County).
  // Queue’s own job board identifies Newark as HQ, checked December 15, 2026.
  // https://www.businesswire.com/news/home/20260630454561/en/
  // https://www.businesswire.com/news/home/20261022494773/en/
  // https://jobs.ashbyhq.com/queueinc
  // Exclude XCENA's $135M Series B. Its August 25 release identifies
  // Seongnam, South Korea as headquarters and Sunnyvale as its US office.
  // The Santa Clara dateline in July was for the FMS conference.
  // https://www.businesswire.com/news/home/20260825275952/en/
  // https://www.morningstar.com/news/business-wire/20260731455701/xcena-unveils-mx1-production-lineup-to-accelerate-push-into-hyperscale-ai-infrastructure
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
  // ChipAgents' releases say Santa Clara, including the December 9 media alert.
  // Use San José for both rounds. The company identifies its San José office
  // as its new headquarters and gives 6280 America Center Drive, Suite 200,
  // as the HQ address. San José's permit 2024-074526 covers that building.
  // Checked December 15, 2026.
  // https://chipagents.ai/about
  // https://chipagents.ai/privacy-policy
  // https://csjpbce.sanjoseca.gov/reportviewer/chronology/chron_2024-03_mar2024.pdf#page=19
  // https://chipagents.ai/newsroom/chipagents-aspencore-weaa-startup-of-the-year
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
  // entries stay, as with ChipAgents A1/A2. The August entry uses "Venture
  // Round" because only secondary coverage calls it a Series D.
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
  //     and the August announcements, so a second entry risks counting
  //     the same raise twice.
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
  //     entries. The company calls this a Series E extension and gives no
  //     valuation for it. Both entries share the committed ayar-labs logo
  //     via SHARED_LOGO_GROUPS.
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
  // following the Ayar Labs two-card precedent.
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
  // Note on the Dec 28-31 2026 sweep (holiday week): no in-coverage round
  // surfaced. VC News Daily's Dec 28-30 lists have no Santa Clara County HQ.
  // Work Insiders lists a Form D for NitinX (Santa Clara, $3.1M, Dec 30) with
  // no announcement found. Card it if the company announces the round.
  // Note on the Dec 24-28 2026 sweep (holiday week): Mundane, announced Dec 15,
  // is the one in-coverage financing. Near-misses so the next cycle doesn't
  // re-verify them:
  //   * Kira's $35M Series B (Dec 17) is tagged Palo Alto by Fundz and several
  //     directories. Its release datelines New York and its About page lists
  //     offices in San Francisco and New York only. Out of coverage.
  //     https://www.kira-learning.com/about
  //   * Form D filings with no announcement found: HYFIX (Santa Clara, $33.3M;
  //     PitchBook calls it a Series A), Alchedata (Sunnyvale, $5M; another
  //     directory says Union City), and Infercloud (San José, $6.3M, filed
  //     Dec 28). Card one if the company announces it.
  //   * VC News Daily's Dec 21-22 lists have no Santa Clara County HQ.
  // Mundane: the company's Dec 15 news item names the lead and participants
  // but gives no amount or round letter, so both stay open here. Crosswalk
  // reports a Dec 18 Form D for $11.04M. Its site lists one office, Palo Alto,
  // and says every role is in person there; EDGAR also lists Palo Alto. Older
  // job posts said East Palo Alto. The NECA count is the company's.
  // https://mundane.co/contact
  // https://mundane.co/news
  {
    id: "mundane",
    name: "Mundane",
    city: "Palo Alto",
    category: "robotics",
    round: "Venture Round",
    amount: "Undisclosed",
    date: "2026-12-15",
    tagline:
      "Palo Alto’s Mundane builds robots that let electricians and other skilled workers do dangerous jobs from a safe distance. The worker wears an exoskeleton that moves the robot’s arms, sees through its cameras, and feels what it touches. Upfront Ventures led the new round, with Toyota Ventures and CIV participating, and Upfront’s Nick Kim joined the board. The company did not disclose the amount. Mundane says more than 100 tradespeople operated the robot at an electrical contractors’ convention in Las Vegas this fall.",
    color: "#1d4ed8",
    url: "https://mundane.co/news/funding-round",
  },
  // Note on the Dec 21-24 2026 sweep: Catharos (announced Dec 18, missed by
  // the prior sweep) is the one in-coverage financing. Near-misses so the next
  // cycle doesn't re-verify them:
  //   * Smash Kitchen's $38M (Insight Partners, Dec 16) is listed under Santa
  //     Clara by Fundz only; Dealroom and TradedVC place it in Los Angeles.
  //   * VC News Daily's Dec 21-22 financings have no Santa Clara County HQ.
  //   * Earendil's $25M seed (SiliconANGLE, Dec 21) is a Vienna company.
  // Catharos's Dec 18 release confirms its Palo Alto headquarters and one
  // $68M total across the seed and Series A. It lists investors without
  // identifying a lead or breaking out the amount for either stage.
  // https://www.globenewswire.com/news-release/2026/12/18/3424315/0/en/nobel-laureate-dr-steve-chu-s-catharos-raises-68-million-and-acquires-flux-xii-to-engineer-carbon-capture-for-commercial-deployment.html
  // The linked Bloomberg report also names the acquired manufacturing arm.
  {
    id: "catharos-seed-series-a",
    name: "Catharos",
    city: "Palo Alto",
    category: "hardware",
    round: "Seed + Series A",
    amount: "$68M",
    date: "2026-12-18",
    tagline:
      "Catharos, a Palo Alto company co-founded by Nobel laureate and former U.S. Energy Secretary Steven Chu, came out of stealth with $68M across its seed and Series A rounds. It is building systems that pull carbon dioxide out of the air using an electrochemical process developed in a Stanford lab, plus flow batteries for long-duration energy storage built on the same chemistry. Backers include General Catalyst, Bezos Expeditions, ARCH Venture Partners, Foresite Capital, Milky Way Investments, and the Rockefeller Foundation. Catharos also bought energy storage company Flux XII and its manufacturing arm, Entrox. CEO Naimish Patel says the first year went to validating the chemistry, and the company is now building a plant.",
    color: "#1e40af",
    url: "https://www.energyconnects.com/news/renewables/2026/december/bezos-rockefeller-back-startup-seeking-to-capture-co2-from-air/",
  },
  // Note on the Dec 17-21 2026 sweep: Colovore and TYLsemi's MediaTek
  // investment are the in-coverage financings. Near-misses so the next cycle
  // doesn't re-verify them:
  //   * The sweep found Mundane's Form D. The company's Dec 15 announcement
  //     and its current Palo Alto office listing support the entry above.
  //   * Kara's $8.2M Initialized seed (TechCrunch, Dec 14) names no city.
  //   * Crosswalk's Dec 17-19 lists and Edith Yeung's Dec 21 list have no
  //     other Santa Clara County HQ.
  // Colovore: its own release datelines Santa Clara, and Morgan Stanley's
  // says it was founded there in 2012. The $600M is a ceiling drawn in stages,
  // so it stays out of the annual total. Morgan Stanley's release counts four
  // operating sites; Colovore's names only Santa Clara as open, so the card
  // gives no count.
  // https://finviz.com/news/434796/morgan-stanley-infrastructure-partners-invests-in-us-data-center-owner-and-developer-colovore
  {
    id: "colovore-preferred-equity",
    name: "Colovore",
    city: "Santa Clara",
    category: "cloud",
    round: "Preferred Equity",
    amount: "Up to $600M",
    date: "2026-12-17",
    tagline:
      "Colovore builds liquid-cooled data centers for companies running AI. Founded in Santa Clara in 2012, it opened its first data center there in 2014 and is planning sites in Reno, Chicago, Austin, and Dallas–Fort Worth designed for racks drawing more than 600 kW. Funds managed by Morgan Stanley Infrastructure Partners committed up to $600M in preferred equity, which Colovore can draw in stages for land, power, and construction. Majority owner King Street Capital Management is adding capital as well. CEO Jeff Springborn says enterprises want high-density capacity close to their data and users.",
    color: "#1e40af",
    url: "https://www.colovore.com/news/colovore-accelerates-expansion-with-preferred-equity-commitment-of-up-to-600-million-from-morgan-stanley-infrastructure-partners",
  },
  // TYLsemi: the release datelines San Jose, Dec 17, and gives no amount.
  // The July round is carded separately as "tylsemi".
  {
    id: "tylsemi-mediatek",
    name: "TYLsemi",
    city: "San José",
    category: "chip",
    round: "Strategic",
    amount: "Undisclosed",
    date: "2026-12-17",
    tagline:
      "The MediaTek Innovation Fund made a strategic investment of undisclosed size in TYLsemi, the San José company building connectivity and power delivery chiplets that can be combined into custom AI chips. TYLsemi says the money strengthens its technology and partner ecosystem for cloud operators and AI model developers that want custom chips sooner. CEO Mohit Gupta called it a key milestone. It follows the $43M round Matter Venture Partners led in July.",
    color: "#7c3aed",
    url: "https://www.tylsemi.ai/press-releases/mediatek-invests-in-tylsemi-to-support-next-generation-ai-infrastructure/",
  },
  // Note on the Dec 14-17 2026 sweep: Aurascape and Rapidflare are the two
  // in-coverage rounds. Near-misses so the next cycle doesn't re-verify them:
  //   * Nuvacore was still "finalizing" its Series A in the latest company and
  //     counsel statements (Latham & Watkins, Dec 1). Card it when it closes.
  //     https://www.lw.com/en/news/2026/12/latham-advises-nuvacore-on-series-a
  //   * VC News Daily's Dec 14-16 lists and TechStartups' Dec 15 list have no
  //     other Santa Clara County HQ. Nearest: RefleXion Medical (Hayward),
  //     SonoMotion (San Mateo), Westmag (South San Francisco), and ClickHouse,
  //     Doppel, SuperDial, Tera AI, and Zoomlogi (San Francisco).
  // Aurascape: the release's dateline and boilerplate both say Santa Clara.
  // The Fortune 500 customers are the company's claim, and none are named.
  {
    id: "aurascape-series-b",
    name: "Aurascape",
    city: "Santa Clara",
    category: "security",
    round: "Series B",
    amount: "$55M",
    date: "2026-12-15",
    tagline:
      "Santa Clara’s Aurascape makes security software that shows companies which AI apps and agents their employees use and blocks risky actions. Seligman Ventures and Mayfield co-led its $55M Series B, with Menlo Ventures, Celesta Capital, and CrossPoint Capital returning. Co-founder and CEO Moinul Khan says Fortune 500 customers already run the platform. The money will expand its sales and customer teams. Total funding is now more than $100M.",
    color: "#1d4ed8",
    url: "https://aurascape.ai/resources/news/aurascape-zero-bypass-ai-security-platform-series-b/",
  },
  // Rapidflare: the company's post is dated Dec 15 and the PR Newswire copy
  // Dec 16. Both say it is headquartered in San José. PitchBook's Los Gatos
  // label and an August Form D predate the announcement. The accuracy figures
  // come from Rapidflare's own benchmark. The post gives 2023 as the founding
  // year, while the company's press kit gives January 2024.
  // https://www.rapidflare.ai/press
  // https://www.prnewswire.com/news-releases/rapidflare-raises-5-7-million-to-build-the-product-intelligence-network-for-the-electronics-industry-302969045.html
  {
    id: "rapidflare-seed",
    name: "Rapidflare",
    city: "San José",
    category: "ai",
    round: "Seed",
    amount: "$5.7M",
    date: "2026-12-15",
    tagline:
      "Rapidflare builds AI agents that help engineers and buyers find the right electronic part, check what works with it, and replace discontinued ones, with each answer traced to the manufacturer’s documents. Four Xilinx alumni, led by CEO Navanee Sundaramoorthy, founded the San José company. Its 28 customers include AMD, Amphenol, and Qorvo. Mucker Capital led the $5.7M seed, with Struck Capital and z21 Ventures returning. Total funding is now $8.2M.",
    color: "#6d28d9",
    url: "https://www.rapidflare.ai/resources/news/rapidflare-seed-funding",
  },
  // Note on the Dec 8-14 2026 sweep: Inco AI and Astrocade's Series B-1 are
  // the in-coverage announced rounds. Near-misses so the next cycle doesn't
  // re-verify them:
  //   * ZutaCore grew its Series C to $125M on Dec 9 (Fundz files it under
  //     San Jose), but its own June Series C release datelines "Foster City,
  //     CA" (San Mateo County) and the boilerplate names no HQ; PitchBook also
  //     says Foster City. Out of coverage.
  //     https://blog.zutacore.com/press-releases/zutacore-100m-series-c-funding-ai-data-center-cooling
  //   * Nuvacore (Santa Clara dateline, Nov 30) said it is still finalizing a
  //     Series A of more than $200M led by Coatue, with Arm expected to join.
  //     Not carded until the company announces the close; card it then.
  //     https://thenextweb.com/news/nuvacore-200m-series-a-2-2bn-valuation-coatue-arm-cpu
  //   * SignalRank (Palo Alto, $28.8M in AlleyWatch's Dec 7 report) is an
  //     algorithmic investment firm and no announcement backs the figure.
  //   * Fundz's Dec 14-20 list (Amca, Antares, NetBox Labs, Odin Dynamics,
  //     Delightful AI, Straddle, Reliever) has no Santa Clara County HQ, and
  //     Tacit Labs, Stag, Lucidean, Overland AI, Brain Co., Vivace (San
  //     Mateo), Ceres, and Formal are all outside.
  // Inco AI: TechCrunch's Dec 8 story calls it "Palo Alto-based"; the
  // company's own launch post gives no city. CEO Lucas Liebenwein; cofounder
  // Zhijian Liu. Token volume is a company figure.
  // https://techcrunch.com/2026/12/08/inco-ai-wants-to-speed-up-ai-inference-using-you-guessed-it-ai-agents/
  {
    id: "inco-ai-seed",
    name: "Inco AI",
    city: "Palo Alto",
    category: "ai",
    round: "Seed",
    amount: "$45M",
    date: "2026-12-08",
    tagline:
      "Palo Alto’s Inco AI raised a $45M seed led by B Capital, E14, and Tectonic. It runs other companies’ AI models on its own servers and uses AI agents to find and fix slowdowns, from the chips up through the model. The six-month-old company, founded by CEO Lucas Liebenwein and Zhijian Liu, says it serves about 4 trillion tokens a day; the money buys more GPUs and inference chips and grows its research team.",
    color: "#4338ca",
    url: "https://inco.ai/blog/introducing-inco-ai/",
  },
  // The Dec 9 announcement gives $60M in new funding and $125M overall.
  // Use the company's total. TechCrunch reported $128M.
  // Only the new $60M belongs in this entry.
  // Astrocade's Dec 9 company release says it is based in Palo Alto. Use the
  // current location for both rounds. The July 2025 release listed Los Altos.
  // https://www.businesswire.com/news/home/20261209283049/en/
  // https://techcrunch.com/?p=3196296
  {
    id: "astrocade-series-b1",
    name: "Astrocade",
    city: "Palo Alto",
    category: "ai",
    round: "Series B-1",
    amount: "$60M",
    date: "2026-12-09",
    tagline:
      "Astrocade announced a $60M Series B-1 co-led by Sequoia Capital and Peak XV, bringing its reported total funding to $125M. Its app turns typed prompts into playable games. Astrocade says monthly players grew from about 5 million in May to more than 15 million in October.",
    color: "#7c3aed",
    url: "https://www.astrocade.com/blog/astrocade-125-million-funding",
  },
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
  // The FDA decision was September 18. Vantis announced the clearance in October.
  // https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfpmn/pmn.cfm?ID=K262817
  {
    id: "vantis-vascular-series-c",
    name: "Vantis Vascular",
    city: "San José",
    category: "medtech",
    round: "Series C",
    amount: "$20M",
    date: "2026-12-01",
    tagline:
      "San José's Vantis Vascular closed a $20M Series C to keep selling CrossFAST, a microcatheter delivery system that helps cardiologists reach hard-to-cross spots in coronary and peripheral arteries and place devices there. Since its January 2025 launch, CrossFAST has been used in more than 1,000 procedures and ordered by more than 60 U.S. hospitals, and the FDA cleared a larger 6F model on September 18. CEO Jason Turner says the money goes to commercialization and new products.",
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
  // Armadin's January Form D gives Palo Alto as its principal place of
  // business. The March release has a San Francisco dateline and no HQ claim.
  // The filing reports a first sale in December 2025. Use the March 10 public
  // announcement for the combined seed and Series A, counting it once.
  // https://www.sec.gov/Archives/edgar/data/2094470/000209447026000001/xslFormDX01/primary_doc.xml
  // CEO Kevin Mandia identifies both leads at https://ballisticventures.com/armadin/
  {
    id: "armadin-seed-series-a",
    name: "Armadin",
    city: "Palo Alto",
    category: "security",
    round: "Seed + Series A",
    amount: "$189.9M",
    date: "2026-03-10",
    tagline: "Palo Alto cybersecurity company Armadin announced $189.9M in combined seed and Series A funding at its March launch. Ballistic Ventures led the seed round and Accel led the Series A.",
    color: "#4f46e5",
    url: "https://www.armadin.com/blog-posts/armadin-secures-record-breaking-189-9m-in-seed-and-series-a-funding-to-combat-the-era-of-ai-driven-hyperattacks",
  },
  // The October 1 release is datelined Palo Alto. The $255.5M Series B is
  // additional funding. The company's rounded $445M total includes March.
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
  // The September release confirms Palo Alto HQ and the $7M seed. Gaia's
  // third score report specifies the classification section of each exam.
  // https://www.gaiadynamics.ai/seed-round
  // https://www.linkedin.com/posts/gaiadynamics_one-perfect-score-and-you-could-call-it-luck-activity-7470526724154359809-z-pe
  {
    id: "gaia-dynamics",
    name: "Gaia Dynamics",
    city: "Palo Alto",
    category: "ai",
    round: "Seed",
    amount: "$7M",
    date: "2026-09-16",
    tagline:
      "Gaia Dynamics helps companies classify products, calculate tariffs and audit customs entries across 48 countries. Emil Stefanutti founded the Palo Alto company in 2024 with Andrew Ng’s AI Fund. Gaia says its AI scored 100% on the product classification section of three consecutive U.S. Customs Broker License Exams. In September 2026, Gaia reported that annual recurring revenue had grown eightfold in 12 months and that it had added nearly 800 accounts. Corazon Capital led the $7M seed round. Lobby Capital joined returning investors AI Fund and Zenda Capital. Gaia said it planned to hire staff and add trade planning tools by year-end.",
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
    // https://verifaix.com/verifaix-raises-5m-seed-funding-co-led-by-bluehill-vc-and-endiya-partners/
    id: "verifaix",
    name: "VerifAIX",
    city: "Cupertino",
    category: "eda",
    round: "Seed",
    amount: "$5M",
    date: "2026-09-16",
    tagline:
      "VerifAIX, a Cupertino startup founded in 2024 by CEO Madhulima Tewari, chief architect Kenneth Roe, and Avner Landver, is building a verification platform around what it calls a Formal Brain: a mathematically grounded model of the design that reads the specification, the RTL, and the existing test assets together, flags where they disagree, and then drives the verification plan, testbenches, assertions, formal analysis, simulation, and coverage closure from there. The pitch is that AI-generated verification needs an independent check that isn't itself a language model guessing. The $5M seed was co-led by Endiya Partners and Bluehill VC, and the company says the platform is already deployed at semiconductor companies on complex control logic and protocol work. The money goes to product development, customer deployments, and engineering hiring across the U.S., India, and Israel, with fabless chipmakers, IP vendors, AI-accelerator startups, and hyperscalers designing their own silicon as the target customers.",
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
  // Maven confirms multiple shifts at one customer. Derbas gave the robot
  // count across deployments and reported uptime for 16-hour workdays.
  // https://www.globenewswire.com/news-release/2026/09/10/3359782/0/en/maven-robotics-raises-100m-series-a-for-the-world-s-first-general-purpose-robotics-system-for-industrial-work.html
  // https://siliconangle.com/2026/09/10/maven-robotics-launches-with-100m-to-scale-its-industrial-robots/
  {
    id: "maven-robotics",
    name: "Maven Robotics",
    city: "Santa Clara",
    category: "robotics",
    round: "Series A",
    amount: "$100M",
    date: "2026-09-10",
    tagline:
      "Santa Clara’s Maven Robotics builds warehouse robots that stack mixed loads on pallets and move totes. Each robot travels at up to 10 mph and can lift up to 30 kilograms with two vacuum-gripper arms. CEO Hamza Derbas and CFO Khalid Derbas founded Maven in 2024. Hamza spent more than two decades developing autonomous systems. Their team includes veterans of Apple, Tesla, Rivian, Cruise, Zoox, Ford, and Archer Aviation. Maven says its robots work multiple shifts a day for a Fortune 250 consumer goods company. In September, Hamza Derbas reported up to eight robots deployed in total and at least 99% uptime over 16-hour workdays. RoboStrategy led the $100M Series A, with LocalGlobe, Vine Ventures, and XTX Ventures participating. Maven had raised about $18M earlier. It plans to build 250 third-generation robots and begin designing a fourth generation. Maven expects its fleets to pass 100,000 hours of autonomous operation by the end of 2026 and a million by the end of 2027.",
    color: "#1E40AF",
    url: "https://www.mavenrobotics.ai/",
  },
  {
    id: "buildcheck",
    // The September wire release spells the CTO's surname Gureiev. Use the
    // spelling on his own profile at https://buildcheck.ai/authors/alex-gureev
    name: "Buildcheck",
    city: "Palo Alto",
    category: "software",
    round: "Series A",
    amount: "$12M",
    date: "2026-09-09",
    tagline:
      "Construction drawings get reviewed by tired humans against hundreds of pages of other drawings, and the mistakes that slip through become change orders, RFIs, and city comments once crews are already on site. Buildcheck, a Palo Alto startup founded out of Stanford by Alexander Michalatos, Andrei Molchynsky, and CTO Alex Gureev, sells a spell-checker for those drawings: computer-vision models that read the plans and run hundreds of automated checks for errors, omissions, and coordination conflicts between disciplines. It has reviewed more than 150,000 drawings and left more than 115,000 review comments so far, and says customers see a 10-35x return on the subscription. Telescope Partners led the $12M Series A, with WND Ventures — the venture arm of DPR Construction, itself a customer — and existing backers Uncork Capital, Salt VC, and Xfund joining; the round comes nine months after a $5.9M seed and takes total funding to $18M. Customers have grown more than fourfold in a year to over 110 paying construction organizations, including DPR, EllisDon, and Power Construction, on data centers, hospitals, and multifamily projects. The capital funds four new modules — Custom Checks that turn a firm's own QA/QC manual into review agents, Diffs that show what changed between revisions, and Code Reviews and Value Engineering, both in beta in the US and Canada.",
    color: "#4338CA",
    url: "https://buildcheck.ai",
  },
  // Cylake's release confirms the $245M is new money. Together with the
  // $45M March seed listed below, it brings the total to $290M.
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
  // TabaPay and its counsel confirm the $155M includes a secondary sale.
  // Only the undisclosed primary portion went to the company.
  // https://www.reedsmith.com/news/reed-smith-represents-tabapay-in-155-million-financing-led-by-ftv-capital/
  {
    id: "tabapay",
    name: "TabaPay",
    city: "Palo Alto",
    category: "fintech",
    round: "Growth",
    amount: "Undisclosed",
    date: "2026-09-02",
    tagline:
      "Palo Alto’s TabaPay processes instant payments and payouts through banks and card networks. FTV Capital led a $155M deal that included both new funding for TabaPay and the purchase of existing shares. The announcement did not say how much went to TabaPay. The company also announced plans to buy Denver’s Transact Bank and rename it TabaBank, subject to regulatory approval.",
    color: "#0F766E",
    url: "https://ftvcapital.com/2026/tabapay-closes-155-million-strategic-growth-financing-led-by-ftv-capital-and-announces-planned-acquisition-of-transact-bank/",
  },
  // Lyte's Jan 5 launch reported $107M in aggregate funding. Its Sep 2
  // release confirms Sunnyvale HQ, a prior Series B and $272M raised since
  // 2021. Only the $165M Series C is a separately announced 2026 round.
  // https://lyte.ai/newslyteemergesfromstealth
  // https://lyte.ai/news/series-c
  {
    id: "lyte-series-c",
    name: "Lyte",
    city: "Sunnyvale",
    // Match the startup directory. This round funds LyteVision's sensors
    // and spatial software for robots, including production deployments.
    category: "robotics",
    round: "Series C",
    amount: "$165M",
    date: "2026-09-02",
    tagline:
      "Robots need cameras, depth, and motion sensors to agree about what is happening at the same instant. Lyte builds that perception stack from its own silicon up: LyteVision fuses coherent 4D vision, high-resolution imaging, and inertial sensing on one synchronized timeline, so robots can track position and motion without reconstructing it later in software. Since emerging from stealth in January, the Sunnyvale company says it has entered production and is shipping to inspection, logistics, and manufacturing customers. Maverick Silicon led the $165M Series C at a $1.6B post-money valuation, with Fidelity, Atreides, Key1, and Ora Global among the investors; total funding is now $272M. The money scales production and hiring across silicon, software, optics, manufacturing, operations, and go-to-market.",
    color: "#8B5CF6",
    url: "https://lyte.ai/news/series-c",
  },
  // Visko compares Orbis with other live generators. Figure 1 of its linked
  // technical report shows one hour of output. The proposed uses come from
  // advisory board chair Michael I. Jordan.
  // https://www.visko.ai/news/visko-closes-10-million-pre-seed-round-and-launches-orbis
  // https://www.prnewswire.com/news-releases/ai-startup-visko-closes-10-million-pre-seed-round-and-launches-orbis-its-first-live-model-302865890.html
  {
    id: "visko",
    name: "Visko",
    city: "Sunnyvale",
    category: "ai",
    round: "Pre-Seed",
    amount: "$10M",
    date: "2026-09-01",
    tagline:
      "Sunnyvale’s Visko raised $10M in a pre-seed round led by Llama Ventures and opened public access to Orbis, its first video model. Viewers can change the prompt while the video streams. Visko reports 4K output at 24 frames per second. Its technical report tracks picture quality during a one-hour test. Founder and CEO Qing (Will) Yin earned a Stanford PhD in computational mathematics and mechanics and spent three years as an Apple researcher. At launch, the 16-person team included veterans of Apple, Google DeepMind, Meta, Amazon and Tesla. Michael I. Jordan, who chairs Visko’s advisory board, cited robotics, simulation, gaming and education as possible uses.",
    color: "#7c3aed",
    url: "https://www.visko.ai/",
  },
  // Guickly’s Form D/A lists San José as its principal place of business.
  // The seed announcement has a San Francisco dateline and quotes the founder
  // on cloud spending. McKinsey’s 39% measures companywide EBIT impact.
  // https://www.sec.gov/Archives/edgar/data/2099642/000209964226000002/xslFormDX01/primary_doc.xml
  // https://www.guickly.com/company/newsroom/seed-funding-announcement
  // https://www.guickly.com/company/about-us
  // https://www.mckinsey.com/capabilities/quantumblack/our-insights/the-state-of-ai-2025
  {
    id: "guickly",
    name: "Guickly",
    city: "San José",
    category: "saas",
    round: "Seed",
    amount: "$4.2M",
    date: "2026-09-01",
    tagline:
      "San José’s Guickly helps companies track which AI tools employees use and how much they cost. It flags unused licenses and lets companies set budgets by employee or tool. Guickly says prompts and source code stay on the customer’s premises. Founder Prashant Jalan says companies spend as much on AI as on cloud infrastructure. In the 2025 McKinsey survey Guickly cited, 39% of respondents said AI affected their organization’s earnings before interest and taxes. Jalan spent eight years at Google, where he helped build the speed limit feature in Google Maps and developed a tool to measure the performance of Google’s AI chips. Engineering Capital led the $4.2M seed round, with Converge VC, Neon Fund and angel investors participating.",
    color: "#2563eb",
    url: "https://guickly.com",
  },
  // SiFly identifies Santa Clara as HQ in its August 26 funding release.
  // https://www.prnewswire.com/news-releases/sifly-raises-20-million-series-a-to-scale-us-production-of-long-endurance-drones-302859985.html
  // Shield lists four earlier companies. PictureTel's 2000 Form 10-K, Item 6,
  // shows annual revenue below $500M for each year from 1996 through 2000.
  // https://shieldcap.com/announcement/investing-in-sifly
  // https://www.sec.gov/Archives/edgar/data/755095/000095013501500620/b38212pce10-k405.htm
  // Use the Q12 product specifications (checked Dec 16, 2026) for flight
  // time and range. Guinness measured a separate prototype flight in 2025.
  // https://sifly.co/q12
  // https://www.guinnessworldrecords.com/world-records/679489-longest-duration-flight-of-an-electrically-powered-prototype-multirotor-drone-5
  // The Sunnyvale lease was under negotiation at the time of the round.
  // https://aviationweek.com/business-aviation/aircraft-propulsion/sifly-raises-20-million-scale-long-endurance-drone-production
  {
    id: "sifly-series-a",
    name: "SiFly",
    city: "Santa Clara",
    category: "robotics",
    round: "Series A",
    amount: "$20M",
    date: "2026-08-26",
    tagline:
      "Santa Clara’s SiFly raised $20M to expand production of its Q12 electric drone and test DronePort, its automated docking system. Shield Capital led the Series A, with Qudit, BBK Capital and Alumni Ventures among the investors. SiFly lists a flight time of 140 minutes and a range of 80 miles for the Q12. In July 2025, a Q12 prototype flew for 3 hours, 11 minutes and 54 seconds, setting a Guinness World Record for electric multirotor prototypes in the 5–20 kg class. Founder Brian Hinman previously co-founded PictureTel, Polycom, 2Wire and Mimosa Networks. In August, Aviation Week reported that SiFly was negotiating a lease on a 15,000-square-foot plant in Sunnyvale and expected to ship about 1,000 Q12s in 2027.",
    color: "#0369a1",
    url: "https://sifly.co",
  },
  // The funding announcement gives the two rounds and San José headquarters.
  // The case study reports a pass rate across four Verilog coding tasks.
  // https://agentrys.ai/news/agentrys-raises-24-5-million
  // https://agentrys.ai/case-studies/cvdp-rtl-coding
  {
    id: "agentrys",
    name: "Agentrys",
    city: "San José",
    category: "eda",
    round: "Seed + Pre-Seed",
    amount: "$24.5M",
    date: "2026-08-26",
    tagline:
      "San José’s Agentrys helps chip designers train AI agents on their own designs using the tools they already license. The company says its agents turned a written specification for a 32-bit processor into a chip layout without human intervention. Agentrys reported a 95.8% pass rate for its Gen 6 system across four types of coding tasks on NVIDIA’s Verilog benchmark. Founder and CEO Mark Ren spent nearly three decades in research at IBM and NVIDIA, where he led the ChipNeMo project. The team includes engineers and researchers from NVIDIA, Meta, AMD, Samsung, Google and Siemens. Etna Labs led the $19.1M seed round after MediaTek led a $5.4M pre-seed. Agentrys plans to use the funding to hire staff, build tools and work with customers on chip verification and physical design. It also has offices in Austin and Taiwan.",
    color: "#4f46e5",
    url: "https://agentrys.ai",
  },
  // Gatik reports on-time delivery across all operations. The order count
  // covers only orders completed without a driver. Customers can change stops.
  // https://archive.gatik.ai/news/coverage/gatik-raises-200-million-series-d-led-by-qia-and-kdt-as-demand-for-driverless-commercial-freight-accelerates/
  // https://archive.gatik.ai/news/coverage/pepsico-and-gatik-announce-multi-year-agreement-to-deploy-autonomous-freight-in-north-america/
  // https://techcrunch.com/2026/08/25/self-driving-truck-startup-gatik-raises-200m-following-pepsico-deal/
  {
    id: "gatik-series-d",
    name: "Gatik",
    city: "Santa Clara",
    category: "robotics",
    round: "Series D",
    amount: "$200M",
    date: "2026-08-25",
    tagline:
      "Santa Clara’s Gatik runs self-driving trucks between distribution centers and stores. Customers can add or remove stops as demand changes. In August, Gatik reported more than $600M in contracted revenue and 85,000 orders completed without a driver. It said 99% of deliveries across all its operations were on time. Customers include Walmart, Kroger, Tyson Foods and Loblaw. Gatik also operated 41 driverless trucks for PepsiCo in Dallas, Phoenix and Northwest Arkansas. Qatar Investment Authority and Koch Disruptive Technologies led the $200M Series D. Millennium Management, ARK Invest, and Intact Private Capital also participated. That brought Gatik’s total funding since it came out of stealth in 2019 to about $500M. Co-founder and CEO Gautam Narang said Gatik planned to expand its team of 350. The company aims to grow its fleet from dozens of driverless trucks to thousands.",
    color: "#1d4ed8",
    url: "https://www.gatik.ai",
  },
  // Celera's announcement confirms its Santa Clara headquarters and the sole investor.
  // https://www.prnewswire.com/news-releases/celera-semiconductor-announces-the-closing-of-a-30m-series-b-financing-round-302858003.html
  // Automated analog layout tools already existed before this round.
  // https://community.cadence.com/cadence_blogs_8/b/cic/posts/apr-automated-place-and-route-for-virtuoso-studio
  {
    id: "celera-semiconductor-series-b",
    name: "Celera Semiconductor",
    city: "Santa Clara",
    category: "eda",
    round: "Series B",
    amount: "$30M",
    date: "2026-08-25",
    tagline:
      "Celera uses Nesto, its patented library of digital models of analog circuit functions, to automate chip design. The company says this helps it deliver custom and standard analog chips faster. Maverick Silicon, already Celera's largest investor, funded the entire $30M Series B. Celera said the money would support its design software and customer projects. CEO Patrick Brockett said Celera was also expanding SiliconGate's team in Portugal after acquiring the company.",
    color: "#7c3aed",
    url: "https://www.celerasemi.com",
  },
  // Corvus's August 25 announcement gives the $20M in new funding and the
  // Mountain View dateline. Participating investor Cibus names it Series A-2.
  // https://www.corvus-robotics.com/company
  // https://cibusfund.com/press/cibus-backs-corvus-robotics/
  {
    id: "corvus-robotics-venture-2026",
    name: "Corvus Robotics",
    city: "Mountain View",
    category: "robotics",
    round: "Series A-2",
    amount: "$20M",
    date: "2026-08-25",
    tagline:
      "Corvus sends autonomous drones through warehouse aisles to scan inventory without markers, beacons, or human operators. The Mountain View company says more than 300 devices are deployed across 26 states, Canada, and Mexico, scanning over one million locations each month. Catalyst Investors led the $20M round, with S2G Investments, Spero Ventures, and F7 Ventures returning and Cibus Capital joining; it brings total funding to $38M. The announcement also moves co-founder and longtime technology chief Mohammed Kabir into the CEO role as Corvus expands its physical-AI platform across warehouse drones, cold-chain inventory, and a forklift-mounted copilot.",
    color: "#0f766e",
    url: "https://www.corvus-robotics.com/pr-kabir-ceo",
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
  // The August release lists HBM, Earlybird and WexMed II as company backers
  // without confirming investments in this round. Davian Sim made the remark
  // about an inflection point. The country count covers regulatory approvals.
  // https://www.shapemem.com/row/secures10million/
  // https://www.shapemem.com/contact/
  {
    id: "shape-memory-medical-convertible",
    name: "Shape Memory Medical",
    city: "San José",
    category: "medtech",
    round: "Convertible",
    amount: "$10M",
    date: "2026-08-23",
    tagline:
      "San José’s Shape Memory Medical makes plugs that block blood flow in selected vessels. The polymer in the plugs expands on contact with blood and the body gradually absorbs it. In August, the company reported regulatory approvals in more than 40 countries and said doctors had used its technology in more than 3,500 patients worldwide. August Global Partners led the $10M convertible note financing, and Taiwania Capital also invested. The money supports two clinical studies. CEO Ted Ruppel said the company had finished enrolling patients in AAA-SHAPE. The five-year study compares standard endovascular repair of an abdominal aortic aneurysm with the same procedure plus the investigational IMPEDE-FX RapidFill device. The second study, FLAGSHIP, is the first human trial of the company’s device for aortic dissection.",
    color: "#0e7490",
    url: "https://www.shapemem.com",
  },
  // Muon's August 20 announcement counts satellites deployed, not a live
  // fleet. The seven launched in the first half are part of the eleven.
  // https://www.muonspace.com/muon-space-closes-250-million-series-c-to-scale-space-infrastructure/
  // https://www.muonspace.com/muon-space-deploys-first-three-operational-firesat-satellites-for-earth-fire-alliance/
  // https://time.com/collections/best-inventions-2025/7318230/firesat/
  {
    id: "muon-space-series-c",
    name: "Muon Space",
    city: "Mountain View",
    category: "hardware",
    round: "Series C",
    amount: "$250M",
    date: "2026-08-20",
    tagline:
      "Muon Space designs and builds satellites, instruments and software through its Mission Foundry. CEO Jonny Dyer says the company can deploy satellite systems in months. In August, Muon reported deploying 11 satellites across six launches, including seven satellites in the first half of 2026. Muon and Earth Fire Alliance developed FireSat with support from Google.org. TIME named the wildfire detection system one of its Best Inventions of 2025. Muon also works on Vindlér 2.0 for SNC. Eclipse Capital led the $250M Series C, bringing total equity funding above $386M. Google, Salesforce Ventures, Galvanize, Wellington Management, I Squared Capital, Woven Capital and several existing investors participated.",
    color: "#1e40af",
    url: "https://www.muonspace.com",
  },
  // MaxQ identifies Khuri-Yakub as Orchard’s co-founder and describes
  // urethral preservation as a design goal of the investigational system.
  // https://www.prnewswire.com/news-releases/maxq-medical-raises-31-5-million-series-a-backed-by-olympus-to-advance-its-prostate-care-platform-302855815.html
  {
    id: "maxq-medical",
    name: "MaxQ Medical",
    city: "Sunnyvale",
    category: "medtech",
    round: "Series A",
    amount: "$31.5M",
    date: "2026-08-20",
    tagline:
      "Sunnyvale’s MaxQ Medical is developing a system that combines ultrasound imaging and targeted prostate treatment in one outpatient procedure. MaxQ designed it to preserve the urethra and reduce side effects. In August, the company said the system was still under clinical evaluation and unavailable for commercial use in the U.S. MaxQ is the first spinout of Orchard Ultrasound Innovation. Stanford professor emeritus Pierre Khuri-Yakub co-founded Orchard and serves as its chief scientific officer. Atlantic Blue Ventures, S3 Ventures and Olympus Innovation Ventures led MaxQ’s $31.5M Series A, with Hillside Capital returning. The money will fund hiring and clinical studies, starting with treatment for benign prostate enlargement. MaxQ plans to study targeted treatment for prostate cancer next.",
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
  // Network Bio's Aug 19 financing and Nov 6 releases both dateline Palo Alto.
  // The August release identifies the $30M+ as the value of a separate agreement.
  // It names investors but does not designate a lead or disclose revenue.
  // https://www.businesswire.com/news/home/20260819858157/en/
  // https://www.businesswire.com/news/home/20261106131705/en/Network-Bio-Announces-Research-Collaboration-with-a-Leading-Academic-Medical-Center-to-Build-AI-Models-of-Human-Disease-from-Biospecimens
  // https://www.businesswire.com/news/home/20260819370032/en/
  // https://pharmaphorum.com/news/50m-network-bio-launch-nvidia-collaboration
  {
    id: "network-bio",
    name: "Network Bio",
    city: "Palo Alto",
    category: "medtech",
    round: "Launch Financing",
    amount: "$50M",
    date: "2026-08-19",
    tagline:
      "Palo Alto’s Network Bio develops AI models to help detect disease and discover new drugs. Its research partners include Mass General Brigham, the University of Pennsylvania and the University of Colorado Anschutz. Network Bio’s research network gives it access to data from more than 500,000 patients through university and hospital biobanks. The company signed a development and licensing agreement worth more than $30M with an unnamed Fortune 100 healthcare company. It is also working with NVIDIA on a model trained on cell-free RNA. Investors in the $50M financing included Section 32, Thiel Bio, Founders Fund, Breyer Capital, Blue Venture Fund and JSL Health Capital. Section 32 managing partner Mike Pellini chairs the board. CEO Asad Ali Ahmad previously worked at Tempus AI.",
    color: "#7e22ce",
    url: "https://www.network.bio",
  },
  // The August dateline matches Proactive AI Lab's Form D principal office
  // in Los Altos. The filing gives gross equity sales without a cash breakdown.
  // https://www.sec.gov/Archives/edgar/data/2148214/000214821426000001/xslFormDX01/primary_doc.xml
  // Counsel confirms Ardenwood led the round. Palona calls $20M total funding,
  // including converted SAFEs, and does not separate the new investment.
  // https://www.prnewswire.com/news-releases/palona-ai-unveils-the-multimodal-ai-operating-layer-for-physical-businesses-302852139.html
  // https://www.foley.com/news/2026/08/foley-represents-palona-ai-in-20m-series-a-funding-round/
  // Use the case study's 18% for overall sales. The release gives 20% for revenue.
  // https://palona.ai/blog/from-pilot-to-profit-shawn-ai-s-second-record-father-s-day-at-cali-bbq-1
  {
    id: "palona-ai",
    name: "Palona AI",
    city: "Los Altos",
    category: "ai",
    round: "Series A",
    amount: "Undisclosed",
    date: "2026-08-17",
    tagline:
      "Palona AI helps restaurants take phone orders, handle catering inquiries and spot food safety issues using footage from their security cameras. Its customers include Din Tai Fung, Mountain Mike's Pizza, Giordano's, Rooted Hospitality and Cali BBQ. Palona reports that Cali BBQ’s overall sales on Father’s Day 2026 rose 18% from Father’s Day 2025. Ardenwood Ventures led the Series A. Palona reported $20M in total funding, including earlier investments that converted to shares. It did not say how much new money the round brought in. Founder and CEO Maria Zhang previously led engineering teams at Google and served as Tinder’s chief technology officer. Co-founder Tim Howes helped develop the Lightweight Directory Access Protocol (LDAP).",
    color: "#c026d3",
    url: "https://palona.ai",
  },
  // Jane Street was both the first customer and the lead investor in August.
  // The shipped systems also run non-transformer models, including Mamba.
  // https://www.globenewswire.com/news-release/2026/08/18/3347095/0/en/etched-raises-700m-at-a-21b-valuation-and-completes-first-customer-delivery-to-jane-street.html
  // https://www.etched.com/progress/from-zero-to-one
  {
    id: "etched-aug-2026",
    name: "Etched",
    city: "San José",
    category: "chip",
    round: "Venture Round",
    amount: "$700M",
    date: "2026-08-18",
    tagline:
      "Etched raised another $700M at a $21B valuation less than a month after its $300M Series C. Jane Street, the trading firm that became Etched’s first customer, led the round after testing the hardware and installing a rack in its data center. Kleiner Perkins, Sequoia, Andreessen Horowitz, Tiger Global, Bain Capital Ventures, Blackstone, Neo, Stripes, Primary and Positive Sum also invested. Etched said it had signed more than $1B in customer contracts. Its systems run both transformer models and other designs such as Mamba.",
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
  // The June and August releases both use San Francisco datelines without
  // naming an HQ. Groq's July Form D lists San José as its principal office.
  // https://www.sec.gov/Archives/edgar/data/1686725/000168672526000003/xslFormDX01/primary_doc.xml
  // Groq reports $650M in June plus $350M in August. Count each round once.
  {
    id: "groq-growth-jun-2026",
    name: "Groq",
    city: "San José",
    category: "cloud",
    round: "Growth",
    amount: "$650M",
    date: "2026-06-22",
    tagline:
      "Disruptive and Infinitum led Groq’s June financing. The San José company said it would use the money to equip its data centers with new hardware, including NVIDIA’s LPX system, to run AI models for customers.",
    color: "#00D4AA",
    url: "https://groq.com/newsroom/groq-raises-usd650m-to-scale-its-ai-inference-cloud-business",
  },
  // The August announcement separates the Series A from June's financing.
  // It reports six million developers and 13 data centers. The June release
  // gives a capacity target, and the December CEO letter above reports actual capacity.
  // https://groq.com/newsroom/groq-closes-usd350-million-series-a-building-the-world-s-leading-ai-inference-cloud
  // https://groq.com/newsroom/groq-raises-usd650m-to-scale-its-ai-inference-cloud-business
  {
    id: "groq-series-a",
    name: "Groq",
    city: "San José",
    category: "cloud",
    round: "Series A",
    amount: "$350M",
    date: "2026-08-17",
    tagline:
      "Disruptive led Groq’s $350M Series A at a $3.5B valuation. Groq said NVIDIA planned to participate. The round followed $650M in June, bringing the summer total to $1B. In August, Groq reported six million developers using its cloud platform across 13 data centers. In December, it reported about 54 megawatts of operating capacity. The company aims to approach 200 megawatts by the end of 2027.",
    color: "#00D4AA",
    url: "https://groq.com",
  },
  // River’s August 11 post names both stages. Count the combined $1.1B once.
  // https://river.ai/series-seed-series-a-funding
  // The company’s wire announcement identifies Palo Alto as headquarters.
  // https://austin.newsnetmedia.com/story/387189/river-ai-raises-1-1b-led-by-general-catalyst-and-amp-pbc-to-build-open-ai-stack/
  {
    id: "river-ai",
    name: "River AI",
    city: "Palo Alto",
    category: "ai",
    round: "Seed + Series A",
    amount: "$1.1B",
    date: "2026-08-11",
    tagline:
      "Palo Alto’s River AI raised $1.1B across its seed and Series A rounds. General Catalyst and AMP PBC led the financing. NVIDIA and AMD Ventures made strategic investments, and Y Combinator and Temasek also participated. River lets developers fine-tune open-weight AI models on their own data and run them through an API that charges by the token. The company says a complex reinforcement learning run can take 15 to 20 minutes. Co-founder and CEO Igor Babuschkin worked at Google DeepMind and OpenAI before co-founding xAI. River also has an office in Austin.",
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
  // Simile names both leads. Its announcement lists the other participants
  // together without distinguishing new and returning investors.
  // https://www.simile.com/blog/series-b
  {
    id: "simile-series-b",
    name: "Simile",
    city: "Palo Alto",
    category: "ai",
    round: "Series B",
    amount: "$200M+",
    date: "2026-07-30",
    tagline:
      "Greenoaks and Index Ventures co-led Simile’s Series B. The Palo Alto company raised more than $200M at a $2B post-money valuation, five months after announcing its $100M Series A. Hanabi, Bain Capital Ventures, A*, Factory, CVS Health Ventures, and Definition also participated. Joon Sung Park, Michael Bernstein, Percy Liang, and Lainie Yallen founded Simile to model human behavior. Companies use its simulations to test how customers might respond to a new product, price, or campaign. Simile names CVS Health, Wealthfront, Deloitte, and Gallup as customers and says it has run tens of millions of simulations for Fortune 100 companies.",
    color: "#4f46e5",
    url: "https://www.simile.com",
  },
  // Eliyan values the company at $1B and describes optical links as
  // complementing its existing electrical connections.
  // https://eliyan.com/news/eliyan-achieves-unicorn-status-with-145-million-series-c/
  {
    id: "eliyan-series-c",
    name: "Eliyan",
    city: "Santa Clara",
    category: "chip",
    round: "Series C",
    amount: "$145M",
    date: "2026-07-29",
    tagline:
      "Seligman Ventures led Eliyan’s $145M Series C at a $1B valuation. Cisco Investments and Lumentum joined as new investors, and Eliyan named Seligman’s Umesh Padval to its board. The Santa Clara company designs connections that move data between processors and memory, between chips, and across server racks. The round funds work on optical links alongside its existing electrical technology. Ramin Farjadrad, Patrick Soheili, and Syrus Ziai founded Eliyan in 2021. The July round followed a $50M strategic investment in January and brought total funding to about $295M.",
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
    city: "San José",
    category: "eda",
    round: "Series A2",
    amount: "$60M",
    date: "2026-07-29",
    tagline:
      "ChipAgents raised $60M in July's Series A2. It raised $50M in February's Series A1, which brought total funding at the time to $74M. Its AI agents take a written chip spec and turn it into production-ready design code, the tests that prove the design works, and automated answers for why a test failed — work that normally eats months of engineer time. B Capital came in new alongside existing backers Bessemer Venture Partners, Micron, MediaTek, Ericsson, and ScOp. In July, ChipAgents reported sixfold growth in annual recurring revenue in the first half of 2026 and deployments at more than 120 semiconductor companies.",
    color: "#7c3aed",
    url: "https://chipagents.ai/newsroom/chipagents-series-a2-134m",
  },
  // The July 2026 release reports the GitHub count without dating Liao’s departure from NVIDIA.
  // https://www.prnewswire.com/news-releases/fish-audio-raises-52m-in-seed-funding-after-turning-passion-project-into-one-of-voice-ais-fastest-growing-companies-302836233.html
  {
    id: "fish-audio",
    name: "Fish Audio",
    city: "Palo Alto",
    category: "ai",
    round: "Seed",
    amount: "$52M",
    date: "2026-07-28",
    tagline:
      "Fish Audio makes speech software that supports more than 83 languages and lets users adjust emotion word by word. The company says its models can clone a voice from a five-second clip in about 15 seconds. It offers open models and a paid API. Co-founder and chief scientist Shijia Liao, a former NVIDIA video researcher, started the open-source Fish Speech project. In July 2026, Fish Audio reported that the project had more than 31,000 GitHub stars and the company had reached $21M in annual recurring revenue and more than 8 million users in its first year. Rissa Cao is co-founder and CEO. Coreline Ventures and Capital Today co-led the $52M seed, with 359 Capital, Play Time, HF0, 645 Ventures, Parable, Carya Venture Partners, and Alphalist Partners joining. Fish Audio said it would use the funding to develop speech models, build an enterprise sales team and expand its integrations with LiveKit and Retell.",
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
      "TYLsemi expects to offer qualified customers samples of its connectivity (TYL.IO) and power delivery (TYL.Power) chiplets in 2027. It also plans a memory connectivity line called TYL.Mem. The company says its TYL.Forge platform can cut the time and cost of developing a custom AI chip by up to 50%. Founders Mohit Gupta (CEO) and Sunil Bhardwaj came from Alphawave, SiFive, Cadence, and Rambus. Matter Venture Partners led the oversubscribed round, with Viola Ventures, GHOVC, and Egis Technology participating.",
    color: "#7c3aed",
    url: "https://www.tylsemi.ai/press-releases/tylsemi-raises-43-million-to-launch-first-full-stack-chiplet-platform-for-custom-ai-silicon/",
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
  // The February release identifies San José as headquarters. The July
  // Series F release separately confirms the earlier $350M+ Series E.
  {
    id: "sambanova-series-e",
    name: "SambaNova Systems",
    city: "San José",
    category: "chip",
    round: "Series E",
    amount: "$350M+",
    date: "2026-02-24",
    tagline:
      "Vista Equity Partners and Cambium Capital led SambaNova’s Series E, with Intel Capital participating. The San José chipmaker raised more than $350M to expand manufacturing and cloud capacity for its SN50 chip.",
    color: "#E85D04",
    url: "https://sambanova.ai/press/sambanova-unveils-fastest-chip-for-agentic-ai-collaborates-with-intel-and-raises-350m",
  },
  {
    id: "sambanova-series-f",
    name: "SambaNova Systems",
    // The July 8 release is datelined at the Paris conference. Its company
    // profile places headquarters in San José, as does the Dec 9 release.
    city: "San José",
    category: "chip",
    round: "Series F",
    amount: "$1B",
    date: "2026-07-08",
    tagline:
      "SambaNova builds chips and systems for running AI models. General Atlantic led the $1B first close of its Series F, valuing the company at $11B. JPMorganChase also chose SambaNova’s SN40 and SN50 systems to run AI models in its own data centers.",
    color: "#7c3aed",
    url: "https://sambanova.ai/press/sambanova-completes-first-close-of-1b-financing-at-11b-valuation",
  },
  // Bespoke announced the two rounds together on July 6. The $40M includes
  // the $8.25M seed round led by 8VC. Count the total once.
  // https://bespokelabs.ai/blog/bespoke-labs-raises-40m-to-build-environments-that-enable-reliable-agents
  // https://bespokelabs.ai/contact
  {
    id: "bespoke-labs",
    name: "Bespoke Labs",
    city: "Mountain View",
    category: "ai",
    round: "Seed + Series A",
    amount: "$40M",
    date: "2026-07-06",
    tagline:
      "Mahesh Sathiamoorthy and Alex Dimakis founded Bespoke Labs in 2024. Developers use its simulated workplaces to train and test AI agents on tasks involving code, software services and messages. The company announced $40M across two rounds. 8VC led the $8.25M seed round, which included Jeff Dean. Wing VC led the Series A, with Mayfield, The House Fund, Tristan Handy and angel investors from Anthropic, OpenAI and Meta participating.",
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
  // The June announcement names both products. It carries a Palo Alto
  // dateline, but the company now lists Mountain View as its US office
  // and hardware development site. PitchBook also places its HQ there.
  // https://www.proception.ai/news/introducing-prohand
  // https://www.proception.ai/privacy
  // https://pitchbook.com/profiles/company/732096-37
  {
    id: "proception",
    name: "Proception",
    city: "Mountain View",
    category: "robotics",
    round: "Seed",
    amount: "$11M",
    date: "2026-06-29",
    tagline:
      "Proception began shipping its tendon-driven robotic hand to researchers and robotics companies in June 2026. The Proception Hand 1.0 has 22 degrees of freedom. The Proception Glove uses the same sensors to record how people handle objects so researchers can train robots to repeat those movements. First Round Capital led the $11M seed round, with Y Combinator and BoxGroup participating.",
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
  // Exaforce lists San José as headquarters despite the San Francisco dateline.
  // Its customer figures measure false positives and investigation time separately.
  // https://www.exaforce.com/ai-info
  // https://www.exaforce.com/about
  // https://www.exaforce.com/press-release/exaforce-raises-125m-series-b-to-combat-ai-powered-attacks-with-real-time-security-reasoning
  {
    id: "exaforce",
    name: "Exaforce",
    city: "San José",
    category: "security",
    round: "Series B",
    amount: "$125M",
    date: "2026-05-12",
    tagline:
      "Exaforce’s AI agents help security teams sort alerts and investigate threats. The company reports that customers saw 90% fewer false alarms. Its Vibe Hunting tool lets analysts search for threats by asking questions in plain language. Its co-founders include Jakub Pavlik and Ankur Singla, who previously built Volterra, a company F5 acquired. HarbourVest, Peak XV, Mayfield, Khosla Ventures and Seligman Ventures participated in the $125M Series B, bringing total funding to $200M.",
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
  // The October announcement identifies April’s $160M as the original Series D.
  // The separate extension above counts only the additional $90M in equity.
  // https://www.vcaonline.com/news/2026102012/reliable-robotics-secures-115m-in-new-capital/
  // https://www.vcaonline.com/news/2026042111/reliable-robotics-announces-160m-in-new-investment/
  // https://dronexl.co/2026/04/21/reliable-robotics-160m-nimble-partners-faa-certification/
  {
    id: "reliable-robotics",
    name: "Reliable Robotics",
    city: "Mountain View",
    category: "robotics",
    round: "Series D",
    amount: "$160M",
    date: "2026-04-21",
    tagline: "Reliable Robotics develops automated flight systems for existing aircraft, starting with the Cessna 208 Caravan. Nimble Partners led the Mountain View company’s $160M Series D in April. RTX Ventures joined as a new investor. The financing brought the company’s total funding to about $300M at a valuation near $1B as it pursued FAA certification.",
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
  // Frore distinguishes its AirJet chip from its LiquidJet cold plate.
  // The $1.64B figure is the valuation at the Series D close.
  // https://www.froresystems.com/media-room/frore-systems-becomes-1-64b-unicorn-as-the-thermal-stack-emerges-as-foundational-infrastructure-for-the-ai-era
  // https://www.frore.com/about-us/leadership
  {
    id: "frore-systems",
    name: "Frore Systems",
    city: "San José",
    category: "chip",
    round: "Series D",
    amount: "$143M",
    date: "2026-03-16",
    tagline: "Frore Systems makes AirJet, a solid-state chip that moves air to cool compact devices, and LiquidJet, a liquid-cooled plate for data center processors. Its $143M Series D valued the San José company at $1.64B.",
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
    city: "San José",
    category: "eda",
    round: "Series A1",
    amount: "$50M",
    date: "2026-02-17",
    tagline: "Agentic AI platform for semiconductor design and verification. ChipAgents reported deployments at 80 semiconductor companies in February 2026. The oversubscribed $50M Series A1, led by TSMC-backed Matter Venture Partners, brought total funding to $74M.",
    color: "#7c3aed",
    url: "https://chipagents.ai/newsroom/chipagents-series-a1-74m",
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
    // Axiado's San José release gives Dec 2 and specifies "$100+ million" in the body.
    id: "axiado",
    name: "Axiado",
    city: "San José",
    category: "security",
    round: "Series C+",
    amount: "$100M+",
    date: "2025-12-02",
    tagline: "Axiado makes chips that monitor and secure servers in AI data centers. Maverick Silicon led the round.",
    color: "#DC2626",
    url: "https://axiado.com/axiado-corporation-raises-100m-in-series-c-funding-to-advance-platform-security-and-system-management-solutions-for-ai-data-centers/",
  },
  // The Palo Alto announcement covers both rounds. The speedup is Vinci's
  // reported maximum, and its FAQ describes how it checks simulation results.
  // https://www.getvinci.ai/news/vinci-emerges-from-stealth-to-transform-semiconductor-design-and-simulation/
  // https://www.getvinci.ai/faq/
  {
    id: "vinci",
    name: "Vinci",
    city: "Palo Alto",
    category: "eda",
    round: "Seed + Series A",
    amount: "$46M",
    date: "2025-12-02",
    tagline: "Vinci says its AI can simulate chip designs up to 1,000 times faster than traditional finite element analysis tools and checks each result against the laws of physics. At launch, Vinci reported that three chipmakers used the software. Eclipse led the seed round and Xora Innovation led the Series A.",
    color: "#6d28d9",
    url: "https://getvinci.ai",
  },
  {
    id: "sunday-robotics",
    name: "Sunday",
    city: "Mountain View",
    category: "robotics",
    round: "Series B",
    amount: "$165M",
    date: "2026-03-12",
    // Sunday identifies Mountain View as its base in the March announcement.
    // https://www.globenewswire.com/news-release/2026/03/12/3254877/0/en/sunday-raises-165m-to-launch-first-autonomous-robots-by-thanksgiving.html
    // https://www.sunday.ai/blog/series-b
    tagline: "Coatue led Sunday’s $165M Series B at a $1.15B valuation. The Mountain View company raised the money to test its robot, Memo, in family homes.",
    color: "#F59E0B",
    url: "https://www.sunday.ai",
  },
  // Exclude Xscape Photonics’ $37M Series A extension. The release used a
  // Santa Clara dateline, but the company lists New Jersey as headquarters
  // and its Form D names Fort Lee as its principal place of business.
  // https://www.linkedin.com/company/xscape-photonics-inc/
  // https://www.sec.gov/Archives/edgar/data/1947986/000194798624000002/xslFormDX01/primary_doc.xml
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
    tagline: "MatX is developing a processor for large language models. Jane Street and Situational Awareness co-led the round.",
    color: "#7C3AED",
    url: "https://matx.com/research/series_b",
  },
  // The February 3 release is datelined Sunnyvale. The prospectus confirms
  // the headquarters there and records one Series H across multiple closings.
  // Count only that private round. The May IPO and the OpenAI loan are separate.
  // https://www.sec.gov/Archives/edgar/data/2021728/000162828026035214/cerebras-424b4.htm
  // https://investors.cerebras.ai/news-releases/news-release-details/cerebras-systems-announces-strong-first-quarter-2026-results
  {
    id: "cerebras-series-h",
    name: "Cerebras Systems",
    city: "Sunnyvale",
    category: "chip",
    round: "Series H",
    amount: "$1B",
    date: "2026-02-03",
    tagline: "Tiger Global led a $1B Series H for Sunnyvale AI chipmaker Cerebras. The round valued the company at about $23B after the investment, three months before its Nasdaq debut.",
    color: "#FF4D00",
    url: "https://www.cerebras.ai/press-release/cerebras-systems-raises-usd1-billion-series-h",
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
  // The March 17 announcement identifies Campbell and distinguishes the three
  // systems already on sale from Telos. The company history gives the year.
  // https://imperativecare.com/news/imperative-care-announces-100-million-financing/
  // https://imperativecare.com/about/
  {
    id: "imperative-care",
    name: "Imperative Care",
    city: "Campbell",
    category: "medtech",
    round: "Convertible",
    amount: "$100M",
    date: "2026-03-17",
    tagline: "Founded in 2015, Campbell-based Imperative Care makes the Zoom Stroke System, Symphony and Prodigy to remove blood clots. The company is developing Telos, a robotic system for procedures inside blood vessels.",
    color: "#0369a1",
    url: "https://imperativecare.com",
  },
  // Genspark's January and March releases both identify its Palo Alto base.
  // They report Series B totals of $300M and $385M, and lifetime totals of
  // $460M and $545M. The November 2025 close of $275M belongs to last year.
  // https://www.prnewswire.com/news-releases/lanchi-ventures-backed-genspark-raises-275m-series-b-launches-ai-workspace-to-put-busywork-on-autopilot-302622111.html
  // https://www.businesswire.com/news/home/20260128322682/en/
  // https://www.businesswire.com/news/home/20260312641003/en/
  {
    id: "genspark-jan-2026",
    name: "Genspark",
    city: "Palo Alto",
    category: "ai",
    round: "Series B extension",
    amount: "$25M",
    date: "2026-01-28",
    tagline: "Palo Alto’s Genspark added $25M to its Series B, bringing the round to $300M. It also introduced voice controls for its AI workspace, which can turn spoken instructions into documents and presentations.",
    color: "#7c3aed",
    url: "https://www.genspark.ai/blog/genspark-ai-workspace-2",
  },
  {
    id: "genspark-mar-2026",
    name: "Genspark",
    city: "Palo Alto",
    category: "ai",
    round: "Series B extension",
    amount: "$85M",
    date: "2026-03-12",
    tagline: "Genspark’s March extension brought its Series B to $385M, up $85M from January. The company plans to use the money to expand Genspark Claw, which handles tasks across several apps on a cloud computer.",
    color: "#7c3aed",
    url: "https://www.genspark.ai/blog/genspark-ai-workspace-3",
  },
  // June added $100M to the March total. UpHonest and Mirae had already invested.
  // https://www.businesswire.com/news/home/20260617758937/en/
  {
    id: "genspark",
    name: "Genspark",
    city: "Palo Alto",
    category: "ai",
    round: "Series B ext.",
    amount: "$100M",
    date: "2026-06-17",
    tagline: "AI-agent startup whose Genspark Super Agent autonomously runs multi-step knowledge work — research, slide decks, documents, and web tasks. This Series B extension brought total Series B funding to $485M and total funding to $645M at a $2.6B valuation, with Sozo Ventures, UpHonest Capital, and Mirae Asset participating. Founded by ex-Baidu exec Eric Jing, former CEO of Baidu's Xiaodu.",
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
    url: "https://www.neye.ai/",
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
    // The April launch release uses a Palo Alto dateline. Aria names Sunnyvale
    // as its headquarters and lists two founders (checked Dec. 16, 2026).
    // https://arianetworks.com/company
    // https://arianetworks.com/articles/aria-launch
    // https://arianetworks.com/articles/launch-blog
    city: "Sunnyvale",
    category: "network",
    round: "Series A",
    // Aria's $125M launch figure includes the July 2025 seed. Forge lists
    // $25M for that seed and $100M for the April 2026 Series A. The April
    // Form D shows the $100M offering with only $73M sold as of the filing.
    // https://forgeglobal.com/aria-networks_stock/
    // https://www.sec.gov/Archives/edgar/data/2093784/000209378426000002/xslFormDX01/primary_doc.xml
    amount: "$100M",
    date: "2026-04-07",
    // Juniper's 2021 Form 10-K reports $176.7M in cash and $2.7M in share-based awards for Apstra.
    // https://www.sec.gov/Archives/edgar/data/1043604/000104360422000017/jnpr-20211231.htm
    tagline: "Aria Networks builds switches and software that connect AI chips in data centers. Customers were already using the technology when Aria launched in April 2026. Co-founder and CEO Mansour Karam previously founded Apstra, which Juniper Networks bought for $179.4 million in 2021.",
    color: "#0369a1",
    url: "https://arianetworks.com",
  },
  {
    id: "alcatraz-ai",
    name: "Alcatraz",
    // The Series B release confirms Cupertino HQ. The growth figure covers
    // adoption in data centers in 2025. The customer list names NFL teams.
    // https://www.alcatraz.ai/press-release/alcatraz-raises-50-million-series-b
    city: "Cupertino",
    category: "security",
    round: "Series B",
    amount: "$50M",
    date: "2026-04-02",
    tagline: "Alcatraz uses facial authentication for building access without storing photos. Founder Vince Gaydarzhiev led iPhone and iPad hardware prototyping at Apple during the development of Face ID. Alcatraz reported that adoption at data centers grew more than 300% in 2025 compared with 2024. Its customers include Fortune 100 companies, U.S. airports and NFL teams.",
    color: "#1d4ed8",
    url: "https://www.alcatraz.ai",
  },
  // Both announcements give Palo Alto as headquarters. Rivian's Q2 filing
  // confirms the March Series A closed and the May shares were Series A-1.
  // https://www.businesswire.com/news/home/20260311414783/en/
  // https://www.businesswire.com/news/home/20260513731983/en/
  // https://www.sec.gov/Archives/edgar/data/1874178/000187417826000054/rivn-20260630.htm
  {
    id: "mind-robotics-series-a",
    name: "Mind Robotics",
    city: "Palo Alto",
    category: "robotics",
    round: "Series A",
    amount: "$500M",
    date: "2026-03-11",
    tagline: "Accel and Andreessen Horowitz led a $500M Series A for Mind Robotics. The Palo Alto company builds robots and trains AI models to handle factory tasks that require dexterity.",
    color: "#7c3aed",
    url: "https://www.mindrobotics.com",
  },
  // https://finance.yahoo.com/news/rivian-spinout-mind-robotics-valued-154827510.html
  {
    id: "mind-robotics",
    name: "Mind Robotics",
    city: "Palo Alto",
    category: "robotics",
    round: "Series A-1",
    amount: "$400M",
    date: "2026-05-13",
    tagline: "Kleiner Perkins led a $400M Series A-1 for Mind Robotics, the industrial robotics company that Rivian CEO RJ Scaringe founded. The May financing brought total funding past $1B. Reuters reported a $3.4B valuation.",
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
  // Axiom's proof release distinguishes the eight solutions ready by the
  // deadline from the full set of twelve. This was the company's own test.
  // https://axiommath.ai/research/from-seeing-why-to-checking-everything/
  // https://axiommath.ai/fundraising/
  // https://menlovc.com/perspective/ai-will-write-all-the-code-mathematics-will-prove-it-works/
  {
    id: "axiom-math-ai",
    name: "Axiom Math",
    city: "Palo Alto",
    category: "ai",
    round: "Series A",
    amount: "$200M",
    date: "2026-03-12",
    tagline:
      "Axiom Math’s AI writes mathematical proofs in Lean, a tool that checks each step. Axiom says its software solved eight of the 12 problems on the 2025 Putnam math exam by the deadline and the other four afterward. Founder Carina Hong won the Morgan Prize and left a Stanford J.D./Ph.D. program to start the company. Menlo Ventures led the $200M Series A at a $1.6B post-money valuation, following a $64M seed round.",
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
  // The TM-Q has pedal assist. The DoorDash announcement covers separate
  // autonomous vehicles in development.
  // https://ridealso.com/products/quad
  // https://ridealso.com/blogs/all/also-partners-with-doordash-to-accelerate-autonomous-delivery
  // https://techcrunch.com/2026/03/31/rivian-spinoff-also-will-build-autonomous-delivery-vehicles-for-doordash/
  {
    id: "also-ev",
    name: "Also",
    city: "Palo Alto",
    category: "hardware",
    round: "Series C",
    amount: "$200M",
    date: "2026-03-31",
    tagline: "Palo Alto’s Also, a Rivian spinoff, makes the TM-B e-bike and the TM-Q, a four-wheeled delivery bike that riders pedal with electric assistance. DoorDash invested in Also’s $200M Series C and partnered with the company to develop autonomous delivery vehicles. Greenoaks led the round, which valued Also at $1B.",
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
    // Both company announcements dateline Santa Clara, also the address in
    // https://www.articul8.ai/terms. Count the January announcement once.
    // $70M was the target. The June close disclosed only the valuation.
    // https://www.globenewswire.com/news-release/2026/01/07/3214657/0/en/genai-company-articul8-ai-raises-series-b-led-by-adara-ventures-surpasses-500m-valuation-in-under-two-years.html
    // https://www.globenewswire.com/news-release/2026/06/16/3312501/0/en/articul8-ai-secures-strategic-investment-from-global-industrial-software-leader-to-complete-series-b.html
    // https://newsroom.intel.com/corporate/generative-ai-news-2024
    amount: "Undisclosed",
    date: "2026-01-07",
    tagline: "Intel and DigitalBridge launched Articul8 in January 2024. Its software lets companies in regulated industries run AI on their own servers. Adara Ventures led the Series B. Articul8 announced the first investment in January 2026 and the final close in June at a $500M pre-money valuation.",
    color: "#0f172a",
    url: "https://articul8.ai",
  },
  // Upscale's January release is datelined Santa Clara. Its company page
  // lists 3101 Jay Street there, which CB Insights identifies as its HQ.
  // The company lists $200M in January and a further $190M in June
  // (id "upscale-ai"). The $500M figure includes earlier seed funding.
  // https://upscale.com/about-us
  // https://www.cbinsights.com/company/upscale-ai
  // https://upscale.com/blogs/upscale-ai-adds-190-million-in-extension-to-series-a-reaching-half-billion-dollars-in-total-funding
  {
    id: "upscale-ai-series-a",
    name: "Upscale AI",
    city: "Santa Clara",
    category: "network",
    round: "Series A",
    amount: "$200M",
    date: "2026-01-21",
    tagline:
      "Santa Clara’s Upscale AI builds networking hardware and software that let data centers connect AI chips from different vendors. Tiger Global, Premji Invest, and Xora Innovation led the $200M Series A. Upscale said it would use the funding to expand its engineering, sales and operations teams.",
    color: "#1e40af",
    url: "https://upscale.com/blogs/from-100m-seed-to-unicorn-in-months-upscale-ai-closes-oversubscribed-200m-series-a-to-build-the-first-pure-play-ai-networking-company",
  },
  // Etched identifies San José as its headquarters. The July release locates
  // the separate production and prototyping facility in Milpitas. Sequoia and
  // Etched list three co-founders.
  // https://www.globenewswire.com/news-release/2026/06/30/3319922/0/en/Etched-Emerges-From-Stealth-With-Working-Chip-800M-Raised-and-Over-1B-in-Customer-Contracts.html
  // https://www.globenewswire.com/news-release/2026/07/23/3332366/0/en/etched-raises-300m-at-a-10-3-billion-valuation-to-scale-production-of-frontier-scale-inference-hardware.html
  // https://sequoiacap.com/companies/etched
  // https://www.etched.com/
  {
    id: "etched",
    name: "Etched",
    city: "San José",
    category: "chip",
    round: "Series C",
    amount: "$300M",
    date: "2026-07-23",
    tagline:
      "Gavin Uberti, Robert Wachen and Chris Zhu founded Etched in 2022 to build hardware for running AI models. Sequoia led the $300M Series C, with a16z, Jane Street, Diffusion and SK hynix participating. The round valued Etched at $10.3B, roughly double its December valuation. The San José company opened an 80,000-square-foot facility in Milpitas for production and prototyping.",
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
  // NuLink is the physical interface. NuGear is the chiplet family.
  // https://eliyan.com/press-release/eliyan-secures-50-million-in-strategic-investments/
  {
    id: "eliyan",
    name: "Eliyan",
    city: "Santa Clara",
    category: "chip",
    round: "Strategic",
    amount: "$50M",
    date: "2026-01-28",
    tagline: "Eliyan’s NuLink interfaces carry data between chips. Its NuGear chiplets connect processors to memory and other components. AMD, Arm, Coherent, Meta, Samsung Catalyst Fund, and Intel Capital participated in the $50M round.",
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
  // The company’s release names Palo Alto as its headquarters despite its
  // San Francisco dateline. The original neocognition.ai link no longer resolves.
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
    url: "https://neocognition.io/press",
  },
  // Both 2026 announcements are datelined San Jose. Point2's 2024 release
  // confirms its headquarters. It raised $22M in 2022 and $22.6M in 2024.
  // https://point2tech.com/point2-technology-announces-22m-investment-to-deliver-the-next-generation-of-data-center-and-5g-connectivity-solutions/
  // https://point2tech.com/point2-tech-secures-23-million-series-b-boost-from-bosch-ventures-and-molex-to-revolutionize-multi-terabit-interconnect-for-ai-and-automotive/
  // CB Insights lists $31.4M in April and $60M in August. These reconcile
  // with Point2's $76M and $136M cumulative totals. Axios confirms August.
  // https://www.cbinsights.com/investor/umc-capital
  // https://www.axios.com/pro/all-deals/2026/08/10/pro-rata-premium-first-look-point2-bowman-jazz
  {
    id: "point2-technology-apr-2026",
    name: "Point2 Technology",
    city: "San José",
    category: "chip",
    round: "Series B extension",
    amount: "$31.4M",
    date: "2026-04-21",
    tagline:
      "San José’s Point2 makes chips that send data between AI processors using radio signals carried through plastic waveguides. Maverick Silicon led the April extension, joined by NVIDIA’s NVentures and UMC Capital. CB Insights puts the new investment at $31.4M. That brought Point2’s Series B funding to $76M in April.",
    color: "#0284c7",
    url: "https://point2tech.com/point2-secures-investment-from-maverick-silicon-with-participation-from-nventures-and-umc/",
  },
  {
    id: "point2-technology",
    name: "Point2 Technology",
    city: "San José",
    category: "chip",
    round: "Series B extension",
    amount: "$60M",
    date: "2026-08-10",
    tagline:
      "LB Investment led Point2’s $60M August extension, bringing the Series B total to $136M. Arm joined as a new investor and Maverick Silicon invested again. Point2 plans to use the money to bring its e-Tube data center connections to market. The company says its cables reach ten times as far as copper cables and use about a third as much power as optical cables.",
    color: "#0284c7",
    url: "https://point2tech.com/point2-completes-136m-series-b-funding-with-arm-lb-investment-and-maverick-silicon/",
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
  // Exclude Lightwheel's March 11 A++ and A+++ rounds from the local total.
  // The March reporting identifies Guanglun Intelligent (Beijing) Technology,
  // which Beijing's investment bureau describes as headquartered in Haidian.
  // Lightwheel's July MANUS release names a Santa Clara headquarters but does
  // not establish that the Santa Clara operation raised the March financing.
  // https://www.bjnews.com.cn/detail/1773220226129690.html
  // https://invest.beijing.gov.cn/zwgk/sqgzdt/202603/t20260313_4556669.html
  // https://lightwheel.ai/media/lightwheel-manus-partnership
  {
    id: "scout-ai",
    name: "Scout AI",
    city: "Sunnyvale",
    category: "ai",
    round: "Series A",
    amount: "$100M",
    date: "2026-04-29",
    // https://www.prnewswire.com/news-releases/scout-ai-raises-100m-series-a-to-build-the-ai-brain-for-unmanned-warfare-302756871.html
    tagline: "Builds FURY, a foundation model that coordinates autonomous unmanned systems across air, land, and sea for defense customers. In April, Scout AI described the round as the largest U.S. defense-tech Series A at the time.",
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
  // Astrocade reported one combined amount on May 5. Keep both stage
  // names and count the $56M once. Lead with Series B as the company
  // does so the directory groups it with that stage. December is separate.
  {
    id: "astrocade",
    name: "Astrocade",
    city: "Palo Alto",
    category: "ai",
    round: "Series B + Series A",
    amount: "$56M",
    date: "2026-05-05",
    tagline: "Astrocade lets people create games from written prompts without coding. It announced $56M across two rounds. Sea led the Series A and Sequoia Capital led the Series B.",
    color: "#7c3aed",
    url: "https://www.astrocade.com/blog/astrocade-raises-56m-funding",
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
  // Hark names San José as its headquarters at https://hark.com/careers.
  // Hark dates its own Series A announcement May 20. Intel Capital's
  // May 21 coverage followed the company announcement.
  {
    id: "hark",
    name: "Hark",
    city: "San José",
    category: "ai",
    round: "Series A",
    amount: "$700M+",
    date: "2026-05-20",
    tagline: "Brett Adcock's (Figure AI, Archer Aviation) new lab building a universal personal AI interface paired with custom hardware. Its first product, the free Hark Pro assistant app, launched October 6 on web, iOS, and Android. Hark says devices will follow in 2027. Parkway Venture Capital led the Series A, which raised more than $700M at a $6B post-money valuation. NVIDIA, AMD Ventures, Brookfield, Qualcomm Ventures, Intel Capital and Salesforce Ventures participated.",
    color: "#4338ca",
    url: "https://hark.com/articles/hark-announces-usd700-million-fundraising-round",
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
const trackedJobs = RANKED_TECH_EMPLOYERS.reduce((total, company) => total + company.sccEmployees, 0);
const leadingEmployers = RANKED_TECH_EMPLOYERS.slice(0, 2);

export const TECH_PULSE = [
  {
    value: `~${Math.round(trackedJobs / 1_000)}K`,
    label: "Jobs covered by estimates",
    note: "Known worksites in Santa Clara County",
  },
  {
    value: leadingEmployers.map(({ name }) => name).join(" & "),
    label: "Largest employers tracked",
    note: `About ${leadingEmployers.map(({ sccEmployeesK }) => `${sccEmployeesK.toLocaleString("en-US")}K`).join(" and ")} local jobs, respectively`,
  },
];

// ── Tech Milestones — "This Week in Silicon Valley History" ─────────────────
// Anniversaries and landmarks keyed by month + day window.
// Each milestone has a window: show it if today is within [month/day ± 7 days].

export interface TechMilestone {
  id: string;
  company: string;
  city: string;           // headquarters associated with the milestone
  foundedYear: number;    // year of the milestone, such as a founding, launch, or IPO
  month: number;          // 1-12
  // Newsletter and social posts treat this as an exact anniversary. If only
  // the launch month is known, use and name a dated announcement or report.
  day: number;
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
    tagline: "Steve Jobs, Steve Wozniak, and Ron Wayne formed the Apple Computer partnership on April 1, 1976.",
    // Los Altos lists the Jobs family garage in its Historic Resources Inventory.
    // https://www.losaltosca.gov/DocumentCenter/View/1473/Section-IV---Historic-Resources-PDF#page=1
    anniversaryNote: "Apple marks its {ordinal} anniversary this month. Steve Jobs, Steve Wozniak, and Ron Wayne formed the partnership in April 1976. The Jobs family garage in Los Altos is on the city's historic resources inventory. Apple incorporated in January 1977.",
    url: "https://computerhistory.org/apple-timeline/",
    chmExhibit: "Apple at 50",
  },
  {
    id: "nvidia",
    company: "NVIDIA",
    city: "Santa Clara",
    foundedYear: 1993,
    month: 4,
    day: 5,
    tagline: "NVIDIA began with 3D graphics for games and multimedia.",
    anniversaryNote: "Jensen Huang, Chris Malachowsky, and Curtis Priem founded NVIDIA on April 5, 1993. The company introduced CUDA in 2006, opening GPU parallel computing to science and research.",
    url: "https://www.nvidia.com/en-us/about-nvidia/corporate-timeline/",
  },
  {
    id: "intel",
    company: "Intel",
    city: "Santa Clara",
    foundedYear: 1968,
    month: 7,
    day: 18,
    tagline: "Robert Noyce and Gordon Moore incorporated Intel on July 18, 1968.",
    // Intel's timeline documents the move from Mountain View to Santa Clara in 1971.
    // https://timeline.intel.com/1971/intel%27s-first-company-owned-facility
    anniversaryNote: "Robert Noyce and Gordon Moore incorporated Intel on July 18, 1968. The company began operations that August in a leased building in Mountain View and moved to its own facility in Santa Clara in 1971.",
    url: "https://www.intel.com/content/www/us/en/history/virtual-vault/articles/intels-founding.html",
  },
  {
    id: "cisco",
    company: "Cisco",
    city: "San José",
    foundedYear: 1984,
    month: 12,
    day: 10,
    tagline: "Networking and cybersecurity giant headquartered in San José.",
    // Cisco dates its founding to December 10, 1984.
    // https://newsroom.cisco.com/c/r/newsroom/en/us/a/y2009/m12/cisco-celebrates-25-years-of-technology-innovation-and-corporate-social-responsibility.html
    anniversaryNote: "Stanford staff members Len Bosack and Sandy Lerner founded Cisco in December 1984. Its first commercial router built on software Stanford research engineer Bill Yeager developed. Cisco later licensed the software from Stanford.",
    url: "https://otl.stanford.edu/news/inside-invention-stanford-router-inspired-cisco",
  },
  {
    id: "amd",
    company: "AMD",
    city: "Santa Clara",
    foundedYear: 1969,
    month: 5,
    day: 1,
    tagline: "Chipmaker whose products include CPUs, graphics processors, and AI accelerators.",
    anniversaryNote: "AMD was founded on May 1, 1969, and established its headquarters in Sunnyvale. The company now has its headquarters in Santa Clara.",
    url: "https://ir.amd.com/contacts-faq/faq",
  },
  {
    id: "hp",
    company: "HP",
    city: "Palo Alto",
    foundedYear: 1939,
    month: 1,
    day: 1,
    tagline: "Bill Hewlett and Dave Packard developed their first product, an audio oscillator, in a Palo Alto garage.",
    // Palo Alto had other technology startups by 1909. HP dates the garage work to 1938.
    // https://s3data.computerhistory.org/core/core-2014.pdf#page=11
    anniversaryNote: "Bill Hewlett and Dave Packard began working in the garage at 367 Addison Avenue in 1938. They formalized their partnership on January 1, 1939, and tossed a coin to decide whose name would come first. California designated the garage a historic landmark in 1987.",
    url: "https://www.hp.com/hpinfo/abouthp/histnfacts/garage/timeline.html",
  },
  {
    id: "google",
    company: "Google",
    city: "Mountain View",
    foundedYear: 1998,
    month: 9,
    day: 4,
    tagline: "Google grew out of a search engine that Larry Page and Sergey Brin built at Stanford.",
    // The court's opinion records the day Google filed its California incorporation papers.
    // https://www.govinfo.gov/content/pkg/USCOURTS-ilnd-1_09-cv-02572/pdf/USCOURTS-ilnd-1_09-cv-02572-2.pdf#page=2
    anniversaryNote: "Google filed its California incorporation papers on September 4, 1998. Its first office was in Susan Wojcicki's garage in Menlo Park.",
    url: "https://about.google/company-info/our-story/",
  },
  {
    id: "yahoo",
    company: "Yahoo",
    city: "Sunnyvale",
    foundedYear: 1995,
    month: 3,
    // Some histories give March 2 for incorporation. Use the start of
    // operations reported in Yahoo's financial statements and annual report.
    // https://www.sec.gov/Archives/edgar/data/1011006/000091205701002192/a2035603zex-99_2.htm
    day: 5,
    tagline: "Pioneer internet portal founded at Stanford and based in Sunnyvale for decades.",
    anniversaryNote: "Yahoo dates the start of its business operations to March 5, 1995. Jerry Yang and David Filo had put their directory of websites online in 1994 while they were graduate students at Stanford.",
    url: "https://www.sec.gov/Archives/edgar/data/1011006/000104746903009670/a2106077z10-k.htm",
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
    foundedYear: 1993,
    month: 3,
    day: 12,
    tagline: "The maker of Quicken went public on March 12, 1993.",
    // Intuit documents the month it began operations and the exact IPO date.
    anniversaryNote: "Intuit went public on March 12, 1993. Co-founders Scott Cook and Tom Proulx began operations in March 1983 and developed Quicken to help people manage their finances.",
    url: "https://investors.intuit.com/company-information/faq",
  },
  {
    id: "sun-microsystems",
    company: "Sun Microsystems",
    city: "Mountain View",
    foundedYear: 1982,
    month: 2,
    day: 24,
    tagline: "Sun Microsystems grew out of a workstation Andy Bechtolsheim built at Stanford.",
    anniversaryNote: "Stanford alumni Andy Bechtolsheim, Vinod Khosla, and Scott McNealy incorporated Sun Microsystems in February 1982. Bill Joy, who helped develop Berkeley Unix, joined soon after and led Sun's software work. The company took its name from the Stanford University Network.",
    url: "https://computerhistory.org/events/sun-founders-panel/",
    defunct: true,
  },
  {
    id: "vmware",
    company: "VMware",
    city: "Palo Alto",
    foundedYear: 1998,
    month: 2,
    day: 10,
    tagline: "VMware developed software that let one x86 computer run several operating systems at once.",
    // The incorporation certificate and the two buyers' closing disclosures.
    // https://www.sec.gov/Archives/edgar/data/1124610/000119312517134600/d330632ddef14a.htm
    // https://www.sec.gov/Archives/edgar/data/790070/000095017204000059/ecmvm.txt
    // https://www.sec.gov/Archives/edgar/data/1730168/000173016824000023/avgo-20240204.htm
    // Broadcom's 2022 estimate included $8 billion in net debt. Use what shareholders received at closing.
    // https://investors.broadcom.com/static-files/232c0cd2-02d9-4704-bb7b-5659cef67fae#page=14
    anniversaryNote: "VMware incorporated on February 10, 1998. Its founders were Diane Greene, Mendel Rosenblum, Scott Devine, Ellen Wang and Edouard Bugnion. EMC bought the Palo Alto company in 2004 for about $625 million. When Broadcom acquired VMware in November 2023, VMware shareholders received about $30.8 billion in cash and Broadcom stock worth $53.4 billion.",
    url: "https://computerhistory.org/blog/turtles-blocks-and-memories/",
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
    tagline: "San José-based maker of Photoshop, Acrobat, and Premiere.",
    // Warnock gives the date. Geschke describes how the company got its name.
    // https://archive.computerhistory.org/resources/access/text/2023/08/102738759-05-01-acc.pdf#page=40
    // https://archive.computerhistory.org/resources/access/text/2018/12/102738493-05-01-acc.pdf#page=32
    anniversaryNote: "John Warnock and Charles Geschke founded Adobe on December 2, 1982, after leaving Xerox PARC. They named the company after Adobe Creek in Los Altos. Their first product, the PostScript programming language, helped make desktop publishing possible.",
    url: "https://blog.adobe.com/en/publish/2022/12/05/celebrating-special-milestone-10-things-you-might-not-know-about-adobes-40-years-innovation",
  },
  {
    id: "netscape",
    company: "Netscape",
    city: "Mountain View",
    foundedYear: 1994,
    month: 4,
    day: 4,
    tagline: "Marc Andreessen and Jim Clark founded the company that made the Netscape Navigator browser.",
    anniversaryNote: "Marc Andreessen and Jim Clark founded Mosaic Communications on April 4, 1994. Andreessen had helped develop the Mosaic browser at the University of Illinois. Clark had co-founded Silicon Graphics. Their new company later took the name Netscape Communications.",
    url: "https://www.computerhistory.org/tdih/april/4/",
    defunct: true,
  },
  {
    id: "yahoo-ipo",
    company: "Yahoo",
    city: "Sunnyvale",
    foundedYear: 1996,
    month: 4,
    day: 12,
    tagline: "Yahoo began as a directory of websites that Jerry Yang and David Filo created at Stanford in 1994.",
    // Yahoo's annual report distinguishes the original directory, incorporation and IPO.
    // https://www.sec.gov/Archives/edgar/data/1011006/000119312516483790/d12894d10k.htm
    anniversaryNote: "Sunnyvale-based Yahoo went public on April 12, 1996. The initial offering of 2.6 million shares at $13 each totaled $33.8 million before fees. Shares reached $43 during the first day of trading and closed at $33.",
    url: "https://www.sfgate.com/business/article/ipo-fever-heats-up-yahoo-stock-shares-in-the-2986831.php",
    defunct: true,
  },
  {
    id: "moores-law",
    company: "Moore's Law",
    city: "Palo Alto",
    foundedYear: 1965,
    month: 4,
    day: 19,
    tagline: "Gordon Moore's 1965 forecast for chip design became known as Moore's Law.",
    // Moore's original forecast covered the next ten years. Intel started operations in Mountain View.
    // https://www.computerhistory.org/semiconductor/assets/media/classic-papers-pdfs/Moore_1965_Article.pdf
    // https://www.intel.com/content/www/us/en/history/virtual-vault/articles/intels-founding.html
    anniversaryNote: "On April 19, 1965, Electronics published an article by Gordon Moore, then research director at Fairchild Semiconductor. He predicted that the number of components on a chip at the lowest cost per component would roughly double each year for a decade. Moore co-founded Intel in 1968. In 1975, he revised the forecast to a doubling about every two years.",
    url: "https://www.computerhistory.org/revolution/artificial-intelligence/12/267",
    defunct: false,
  },
  {
    id: "linkedin",
    company: "LinkedIn",
    city: "Mountain View",
    foundedYear: 2003,
    month: 5,
    day: 5,
    tagline: "LinkedIn launched its professional networking site on May 5, 2003.",
    // Microsoft announced the acquisition agreement and its value in June 2016.
    // https://news.microsoft.com/source/2016/06/13/microsoft-to-acquire-linkedin/
    anniversaryNote: "LinkedIn launched publicly on May 5, 2003, after starting in co-founder Reid Hoffman's living room. In June 2016, Microsoft announced a $26.2 billion deal to buy LinkedIn.",
    url: "https://careers.linkedin.com/WhyLinkedIn",
  },
  {
    id: "java",
    company: "Java (Sun Microsystems)",
    city: "Mountain View",
    foundedYear: 1995,
    month: 5,
    day: 23,
    tagline: "Sun Microsystems introduced the Java programming language at its 1995 SunWorld conference.",
    // Oracle dates the public demo. The Green team moved off Sun's main campus in April 1991.
    // https://docs.oracle.com/cd/E19226-01/820-7759/gcrkp/index.html
    // https://www.oracle.com/a/ocom/docs/dc/ww-brief-history-java-infographic.pdf
    // https://www.computerhistory.org/tdih/february/1/
    anniversaryNote: "Sun Microsystems, based in Mountain View, introduced Java to the public on May 23, 1995. The language grew out of the Green project, which James Gosling, Mike Sheridan and Patrick Naughton started in 1991 to explore software for consumer electronics. In April 1991 the team moved to an office on Sand Hill Road in Menlo Park.",
    url: "https://www.wired.com/1995/12/java-saga/",
    defunct: false,
  },
  {
    id: "intel-4004",
    company: "Intel 4004",
    city: "Santa Clara",
    foundedYear: 1971,
    month: 11,
    day: 15,
    tagline: "Intel announced the commercial release of its 4004 microprocessor on November 15, 1971.",
    // Intel's timeline gives the announcement date and the 2,300-transistor count.
    // https://timeline.intel.com/1971/the-first-programmable-microprocessor%3A-the-4004
    anniversaryNote: "The Intel 4004 began as a project for Japanese calculator maker Busicom. Intel engineers Ted Hoff, Federico Faggin, and Stan Mazor worked with Busicom's Masatoshi Shima on the chipset. The 4004 put a programmable processor with 2,300 transistors on one chip.",
    url: "https://www.intel.com/content/www/us/en/history/virtual-vault/articles/the-intel-4004.html",
    defunct: false,
  },
  {
    id: "atari-2600",
    company: "Atari 2600",
    city: "Sunnyvale",
    foundedYear: 1977,
    month: 10,
    day: 17,
    // The issue date anchors the report. The console was already shipping that summer.
    // Television Digest, Oct. 17, 1977, p. 10, left column.
    // https://www.atariarchive.org/wp-content/uploads/2021/05/Weekly-Television-Digest-1977-10-17.png
    tagline: "Sunnyvale's Atari originally sold the Atari 2600 as the Video Computer System.",
    anniversaryNote: "On October 17, 1977, Television Digest reported that Atari had shipped 90,000 Video Computer Systems in two and a half months. Atari product manager Patrick Kearney said the console came with Combat and that the company had begun shipping eight more game cartridges three weeks earlier.",
    url: "https://www.computerhistory.org/timeline/1977/",
    defunct: true,
  },
  {
    id: "atari-founding",
    company: "Atari",
    city: "Sunnyvale",
    foundedYear: 1972,
    month: 6,
    day: 27,
    tagline: "Nolan Bushnell and Ted Dabney founded Atari on June 27, 1972. Its first hit was the arcade game Pong.",
    // https://www.computerhistory.org/siliconengine/companies/
    anniversaryNote: "Nolan Bushnell and Ted Dabney had already designed the arcade game Computer Space before they founded Atari. Engineer Allan Alcorn built the Pong prototype, which Atari tested at Andy Capp's bar in Sunnyvale in 1972.",
    url: "https://computerhistory.org/stories/computers-and-games-love-story/",
    defunct: true,
  },
  {
    id: "palm-computing",
    company: "Palm Computing",
    city: "Los Altos",
    foundedYear: 1992,
    // Palm's first public software announcement gives an exact date.
    month: 2,
    day: 19,
    tagline: "Palm Computing announced plans to develop handheld software on February 19, 1992.",
    // Palm's anniversary timeline dates its founding to January and Dubinsky's arrival later.
    // https://www.pencomputing.com/palm/palm_timeline.pdf
    anniversaryNote: "Jeff Hawkins founded Palm Computing in January 1992, and Donna Dubinsky joined later that year. The company announced its handheld software work from Menlo Park on February 19. By 1993 it was based in Los Altos, where it went on to develop the Pilot organizer.",
    url: "https://archive.computerhistory.org/resources/access/text/2022/12/102776430-05-01-acc.pdf#page=39",
    defunct: true,
  },
  {
    id: "netscape-ipo",
    company: "Netscape",
    city: "Mountain View",
    foundedYear: 1995,
    month: 8,
    day: 9,
    tagline: "Mountain View browser maker Netscape closed its first trading day at more than twice its offering price.",
    // The SEC records the offer price, first trade, daily high and close separately.
    // https://www.sec.gov/enforcement-litigation/administrative-law-judges-decisions/144
    anniversaryNote: "Netscape priced its initial public offering at $28 a share. When trading began on August 9, 1995, the first shares changed hands at $71. The stock reached $75 in the first hour and closed at $58.25.",
    url: "https://www.sfgate.com/business/article/Netscape-Mania-Sends-Stock-Soaring-Internet-3026540.php",
    defunct: true,
  },
  {
    id: "intel-pentium",
    company: "Intel Pentium",
    city: "Santa Clara",
    foundedYear: 1993,
    month: 3,
    day: 22,
    tagline: "Intel introduced its first Pentium processors in March 1993.",
    // Intel's chip timeline gives the transistor counts. Speed comparisons depend on the 486 model and workload.
    // https://www.intel.com/content/dam/www/public/us/en/documents/corporate-information/history-intel-chips-timeline-poster.pdf
    anniversaryNote: "On March 22, 1993, Santa Clara-based Intel introduced the Pentium processor in 60 MHz and 66 MHz versions. The chip had 3.1 million transistors, up from 1.2 million in the original Intel486.",
    url: "https://www.intel.com/pressroom/kits/quickrefyr.htm",
    defunct: false,
  },
  {
    id: "mac-introduction",
    company: "Apple Macintosh",
    city: "Cupertino",
    foundedYear: 1984,
    month: 1,
    day: 24,
    tagline: "Apple introduced the Macintosh on January 24, 1984, at De Anza College in Cupertino.",
    // The original Macintosh manual was published by Apple in 1984.
    // https://lastin.dti.supsi.ch/VET/sys/Apple/MAC-128K/Macintosh_Manual_1984.pdf#page=2
    anniversaryNote: "Steve Jobs demonstrated the Macintosh at De Anza College on January 24, 1984. The computer shipped with a mouse, a graphical desktop, and an owner's manual that explained how to use them. Apple's Macintosh commercial had aired during the Super Bowl two days earlier.",
    url: "https://www.computerhistory.org/tdih/january/24/",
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
    tagline: "Apple announced the first iPod in Cupertino on October 23, 2001. Its 5 GB drive could hold up to 1,000 songs.",
    // iTunes debuted before the iPod. The separate music store opened in 2003.
    // https://www.apple.com/newsroom/2001/01/09Apple-Introduces-iTunes-Worlds-Best-and-Easiest-To-Use-Jukebox-Software/
    // https://www.apple.com/newsroom/2003/04/28Apple-Launches-the-iTunes-Music-Store/
    // https://www.apple.com/newsroom/2007/04/09100-Million-iPods-Sold/
    anniversaryNote: "Apple introduced the iPod on October 23, 2001, and put it on sale November 10 for $399. The player synced songs and playlists from iTunes, which Apple had introduced that January. Apple opened the iTunes Music Store in April 2003 and announced in April 2007 that it had sold 100 million iPods.",
    url: "https://www.apple.com/newsroom/2001/10/23Apple-Presents-iPod/",
    defunct: true,
  },
  {
    id: "android",
    company: "Android",
    city: "Mountain View",
    foundedYear: 2007,
    month: 11,
    day: 5,
    tagline: "Google and the Open Handset Alliance announced the Android mobile platform on November 5, 2007.",
    // T-Mobile's October release confirms the U.S. retail date.
    // https://www.t-mobile.com/news/press/t-mobile-launches-the-highly-anticipatedt-mobile-g1
    // https://www.t-mobile.com/news/press/t-mobile-unveils-the-t-mobile-g1-the-first-phone-powered-by
    anniversaryNote: "Google and its Open Handset Alliance partners announced Android as an open-source platform for mobile phones in November 2007. The first Android phone was the HTC-built T-Mobile G1, which went on sale in the U.S. on October 22, 2008.",
    url: "https://googlepress.blogspot.com/2007/11/industry-leaders-announce-open-platform.html",
    defunct: false,
  },
  {
    id: "tesla",
    company: "Tesla",
    city: "Palo Alto",
    foundedYear: 2003,
    month: 7,
    day: 1,
    tagline: "Tesla Motors incorporated on July 1, 2003, and moved its headquarters to Palo Alto in 2010.",
    // Tesla's December 2021 filing gives the date of the Austin move.
    // https://www.sec.gov/Archives/edgar/data/1318605/000156459021058953/tsla-8k_20211201.htm
    anniversaryNote: "Martin Eberhard and Marc Tarpenning founded Tesla Motors in 2003. Tesla's 2010 filings describe its move to 3500 Deer Creek Road in Palo Alto for headquarters and powertrain operations. The company relocated its headquarters to Austin on December 1, 2021.",
    url: "https://www.sec.gov/Archives/edgar/data/1318605/000119312510017054/ds1.htm",
    defunct: false,
  },
  {
    id: "intel-core2",
    company: "Intel Core 2",
    city: "Santa Clara",
    foundedYear: 2006,
    month: 7,
    day: 27,
    tagline: "Intel introduced Core 2 Duo and Core 2 Extreme processors in Santa Clara on July 27, 2006.",
    anniversaryNote: "Intel unveiled Core 2 Duo and Core 2 Extreme chips for desktop and laptop PCs and workstations. Intel reported up to 40% better performance for the desktop version in comparisons with Intel's previous top processor.",
    url: "https://www.intel.com/pressroom/archive/releases/2006/20060727comp.htm",
    defunct: false,
  },
  {
    id: "apple-think-different",
    company: "Apple 'Think Different'",
    city: "Cupertino",
    foundedYear: 1997,
    month: 9,
    day: 28,
    tagline: "Apple's first 'Think Different' commercial aired during ABC's broadcast of Toy Story on September 28, 1997.",
    anniversaryNote: "Apple and TBWA Chiat/Day launched the campaign with a 60-second spot during ABC's broadcast of Toy Story. The ad featured black-and-white images of people including Albert Einstein, Amelia Earhart, and Muhammad Ali. The campaign also ran in print and on billboards.",
    url: "https://www.mactech.com/1997/09/27/md1-apple-launches-brand-advertising-campaign/",
    defunct: false,
  },
  {
    id: "apple-ipo",
    company: "Apple IPO",
    city: "Cupertino",
    foundedYear: 1980,
    month: 12,
    day: 12,
    tagline: "Cupertino's Apple Computer went public on December 12, 1980, at $22 a share.",
    anniversaryNote: "Apple's prospectus priced the initial 4.6 million shares at $22 each, for a $101.2 million offering. Apple offered 4 million shares and expected to receive $82.8 million after underwriting fees and before other expenses. Existing shareholders offered the remaining 600,000 shares. At the offer price, the share count in the prospectus put Apple's market value at about $1.19 billion. By then, Apple was based on Bandley Drive in Cupertino.",
    url: "https://assets.fastcompany.com/asset_files/-/2016/04/01/Apple_IPO-2.pdf",
    defunct: false,
  },
  {
    id: "intel-8086",
    company: "Intel 8086",
    city: "Santa Clara",
    foundedYear: 1978,
    month: 6,
    day: 8,
    tagline: "Intel introduced the 8086 on June 8, 1978, establishing the x86 instruction set.",
    // IBM documents the processor used for its 1981 PC.
    // https://www.ibm.com/history/personal-computer
    anniversaryNote: "The Intel 8086 was a 16-bit processor that could address 1 MB of memory. IBM chose the related 8088 for its first personal computer, released in 1981.",
    url: "https://www.intel.com/pressroom/kits/quickrefyr.htm",
    defunct: false,
  },
  {
    id: "palmpilot-launch",
    company: "Pilot 1000 and 5000",
    city: "Los Altos",
    foundedYear: 1996,
    month: 1,
    day: 29,
    tagline: "U.S. Robotics announced the Pilot 1000 and 5000 handheld organizers on January 29, 1996.",
    // Palm's trademark filing distinguishes the 1996 Pilot and 1997 PalmPilot models.
    // https://ttabvue.uspto.gov/ttabvue/ttabvue-91154759-OPP-17.pdf#page=24
    anniversaryNote: "U.S. Robotics announced the Pilot 1000 and 5000 in January 1996. Developed by Palm Computing in Los Altos, the organizers went on sale that March and could sync contacts and appointments with a PC. The PalmPilot Personal and Professional followed in March 1997.",
    url: "https://www.palminfocenter.com/news/8493/pilot-1000-retrospective",
    defunct: true,
  },
  {
    id: "hp35-calculator",
    company: "Hewlett-Packard",
    city: "Cupertino",
    foundedYear: 1972,
    month: 1,
    day: 4,
    tagline: "Hewlett-Packard introduced the HP-35, the first handheld scientific calculator, in January 1972.",
    // HP's January 1972 magazine identifies the Cupertino group and the price.
    // https://www.hp.com/hpinfo/abouthp/histnfacts/publications/measure/pdf/1972_01.pdf#page=2
    anniversaryNote: "HP dates the HP-35's introduction to January 4, 1972. Its Advanced Products group in Cupertino developed the 35-key calculator. It sold for $395 and could perform trigonometric and logarithmic calculations in a device small enough for a shirt pocket.",
    url: "https://www.hewlettpackardhistory.com/item/marketed-to-the-consumer-2/",
    defunct: false,
  },
  {
    id: "app-store-launch",
    company: "Apple",
    city: "Cupertino",
    foundedYear: 2008,
    month: 7,
    day: 10,
    tagline: "The App Store opened through iTunes on July 10, 2008, and reached the original iPhone through a software update the next day.",
    // Apple's July 14 release gives the first-weekend download count.
    // https://www.apple.com/newsroom/2008/07/14iPhone-App-Store-Downloads-Top-10-Million-in-First-Weekend/
    anniversaryNote: "Apple opened the App Store through iTunes on July 10, 2008. The iPhone 3G went on sale the next day with the store built in, and existing iPhone owners could get it with the free iPhone 2.0 update. More than 500 native apps were available at launch, and Apple reported more than 10 million downloads over the first weekend.",
    url: "https://www.apple.com/newsroom/2008/07/10iPhone-3G-on-Sale-Tomorrow/",
    defunct: false,
  },
  {
    id: "google-ipo",
    company: "Google",
    city: "Mountain View",
    foundedYear: 2004,
    month: 8,
    day: 19,
    tagline: "Google began trading on Nasdaq on August 19, 2004, after pricing its IPO at $85 a share.",
    // Nasdaq documents the first trading day. Google dates the launch of Gmail to April 1.
    // https://www.nasdaq.com/articles/if-you-had-invested-google-its-ipo-youd-have-much-today
    // https://blog.google/products-and-platforms/products/gmail/hitting-send-on-the-next-15-years-of-gmail/
    anniversaryNote: "Google's IPO priced just over 19.6 million shares at $85 each, valuing the company at about $23 billion. Gmail was already available when Google went public. The company had launched it on April 1, 2004.",
    url: "https://www.sec.gov/Archives/edgar/data/1288776/000119312504143377/d424b4.htm",
    defunct: false,
  },
  // Apple's December 20 announcement put the deal at $400M. The 1997 10-K
  // records the February closing and final purchase price, including costs.
  // https://d1lge852tjjqow.cloudfront.net/CIK-0000320193/1062fb43-abf2-4c3b-aa96-749883b02bdd.pdf#page=7
  {
    id: "apple-acquires-next",
    company: "Apple",
    city: "Cupertino",
    foundedYear: 1996,
    month: 12,
    day: 20,
    tagline: "Apple announced its deal to buy NeXT on December 20, 1996, bringing Steve Jobs back to Cupertino.",
    anniversaryNote: "Apple announced on December 20, 1996 that it had agreed to buy Redwood City's NeXT Software in a deal then valued at $400 million. The acquisition closed on February 4, 1997. Apple's annual filing recorded a $427 million purchase price, including closing costs and assumed liabilities. Jobs returned as an adviser and became interim CEO later that year. NeXT's operating system became the basis for Mac OS X and later iOS.",
    url: "https://d18rn0p25nwr6d.cloudfront.net/CIK-0000320193/b0bcedc7-e4d8-4a39-8f03-5b99f88e8f91.html",
    defunct: false,
  },
  {
    id: "iphone-announcement",
    company: "Apple",
    city: "Cupertino",
    foundedYear: 2007,
    month: 1,
    day: 9,
    tagline: "Apple announced the original iPhone at Macworld Expo on January 9, 2007, combining a phone, an iPod and a web browser.",
    // Apple's App Store opened in July 2008, about 18 months after the iPhone announcement.
    // https://www.apple.com/newsroom/2008/07/10iPhone-3G-on-Sale-Tomorrow/
    anniversaryNote: "Steve Jobs introduced the original iPhone at Macworld Expo in San Francisco on January 9, 2007. It combined phone calls, music and web browsing on a multi-touch screen with an on-screen keyboard. Apple announced 4 GB and 8 GB models at $499 and $599, respectively. The App Store opened in July 2008.",
    url: "https://www.apple.com/newsroom/2007/01/09Apple-Reinvents-the-Phone-with-iPhone/",
    defunct: false,
  },
  {
    id: "apple-retail",
    company: "Apple",
    city: "Cupertino",
    foundedYear: 2001,
    month: 5,
    day: 19,
    tagline: "Apple opened its first two retail stores on May 19, 2001, at Tysons Corner Center in Virginia and Glendale Galleria in California.",
    anniversaryNote: "Apple opened its first two stores on May 19, 2001. The stores let shoppers try Macs and get help at the Genius Bar. Apple reported $599,000 in combined sales during the first two days.",
    url: "https://www.apple.com/newsroom/2001/05/21Apple-Retail-Stores-Welcome-Over-7700-People-in-First-Two-Days/",
    defunct: false,
  },
  {
    id: "oracle",
    company: "Oracle",
    city: "Santa Clara",
    foundedYear: 1977,
    month: 6,
    day: 16,
    tagline: "Oracle began as Software Development Laboratories, a consulting firm with its first office in Santa Clara.",
    // Oracle dates the California incorporation. Ellison recalls the initial investment and IBM research.
    // https://investor.oracle.com/faq/default.aspx
    // https://www.americanhistory.si.edu/comphist/le1.html
    // https://docs.oracle.com/html/E25789_01/intro.htm
    anniversaryNote: "The company that became Oracle incorporated in California on June 16, 1977. Oracle credits Larry Ellison, Bob Miner and Ed Oates as founders. Ellison recalled starting with $2,000 and drawing on IBM research. In 1979 the company released Oracle V2, a relational database that customers could query using SQL.",
    url: "https://www.oracle.com/corporate/",
  },
  {
    id: "iphone-on-sale",
    company: "Apple",
    city: "Cupertino",
    foundedYear: 2007,
    month: 6,
    day: 29,
    tagline: "The original iPhone went on sale in the U.S. on June 29, 2007, at Apple and select AT&T stores.",
    // Apple's Form 10-Q gives the sales count through June 30.
    // https://www.sec.gov/Archives/edgar/data/320193/000110465907059873/a07-19295_110q.htm
    anniversaryNote: "The original iPhone went on sale at 6 p.m. local time on June 29, 2007. The 4 GB model cost $499 and the 8 GB model cost $599. Apple reported 270,000 iPhones sold through June 30, the end of its fiscal quarter.",
    url: "https://www.apple.com/newsroom/2007/06/28iPhone-Premieres-This-Friday-Night-at-Apple-Retail-Stores/",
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
    // The recap counts sessions and speakers for the March 2026 event.
    // https://blogs.nvidia.com/blog/gtc-2026-news/
    description: "NVIDIA reported 1,000 sessions and 2,000 speakers at its 2026 conference on AI and accelerated computing in San José. Jensen Huang delivered the keynote at SAP Center.",
    url: "https://www.nvidia.com/gtc/",
    scale: "global",
  },
  {
    id: "startup-grind",
    name: "Startup Grind Conference",
    organizer: "Startup Grind",
    venue: "Fox Theatre",
    city: "Redwood City",
    typicalMonth: 4,
    typicalDay: 28,
    typicalEndDay: 29,
    // The organizer describes its global community separately from attendance at the Fox Theatre.
    // https://www.startupgrind.com/events/details/startup-grind-silicon-valley-san-francisco-bay-area-presents-startup-grind-conference/cohost-kamwokya/
    description: "Startup Grind brings founders, investors, and startup teams to Redwood City to discuss fundraising and building companies.",
    url: "https://www.startupgrind.com/conference/",
    scale: "global",
  },
  {
    id: "rsa-conference",
    name: "RSA Conference",
    organizer: "RSA Conference LLC",
    venue: "Moscone Center",
    city: "San Francisco",
    // Dates vary by year. The 2026 edition ran March 23–26 and the 2027 dates are April 5–8.
    // https://www.rsaconference.com/library/press-release/2026-opening-release
    // https://www.rsaconference.com/library/press-release/2026
    typicalMonth: 4,
    description: "This annual cybersecurity conference drew nearly 44,000 attendees to San Francisco's Moscone Center in March 2026.",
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
    description: "Google's annual developer conference at Shoreline Amphitheatre, right next to the Googleplex. Keynotes stream free online.",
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
    description: "The Open Compute Project's annual gathering covers open hardware and software for racks, cooling, interconnects, and AI data centers. The sold-out October 2026 summit drew 15,000 attendees to San José, up from 10,835 in 2025. The summit moves to Moscone Center in San Francisco in 2027.",
    // https://www.opencompute.org/events/ocp-summit/2027-ocp-global-summit/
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
    description: "At this conference on high-performance chips, companies present the architectures behind new processors, GPUs, and AI accelerators. Stanford hosted the August 2026 conference.",
    url: "https://hotchips.org/",
    scale: "global",
  },
];
