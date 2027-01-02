#!/usr/bin/env node
/**
 * generate-scc-food-openings.mjs
 *
 * Fetches restaurant permit data from Santa Clara County DEH Plan Check Progress API
 * to surface newly opened and coming-soon food businesses across the South Bay.
 *
 * Data source: data.sccgov.org resource skd7-7ix3 (SCC Plan Check Progress)
 * robots.txt at data.sccgov.org: permissive, SODA API (/resource/*) fully open.
 *
 * Run: node scripts/generate-scc-food-openings.mjs
 */

import { readFileSync, existsSync } from "fs";
import { writeFileAtomic } from "./lib/io.mjs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import Anthropic from "@anthropic-ai/sdk";
import { loadEnvLocal } from "./lib/env.mjs";
import { catSignal } from "./lib/notify.mjs";
import {
  assessFoodSourceFreshness,
  fetchSccFoodPage,
  generateFoodBlurbMap,
  hasSourceBackedFoodType,
  isNeutralInspectionBlurb,
} from "./lib/scc-food-generation.mjs";
import {
  classifyFinalInspection,
  discardConflictingFoodPhotos,
  foodPhotoCacheKey,
  isAddressDerivedBusinessName,
  isVerifiedOpeningRecord,
  localPlaceMatchesFoodItem,
  normalizeSouthBayAddress,
  placeMatchesFoodItem,
} from "./lib/scc-food-openings.mjs";

loadEnvLocal();

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = join(__dirname, "..", "src", "data", "south-bay", "scc-food-openings.json");
const PHOTO_CACHE_PATH = join(__dirname, "..", "src", "data", "south-bay", "scc-food-photo-cache.json");
const IMAGE_CACHE_PATH = join(__dirname, "..", "src", "data", "south-bay", "scc-food-image-cache.json");
const PLACES_PATH = join(__dirname, "..", "src", "data", "south-bay", "places.json");

const API_BASE = "https://data.sccgov.org/resource/skd7-7ix3.json";
const LOOKBACK_DAYS = 45;
const LOOKBACK_DATE = new Date(Date.now() - LOOKBACK_DAYS * 86400000).toISOString().split("T")[0];

// The cited opening source establishes the date. Include a venue only when
// that source also confirms the business and address independently of SCC.
const VERIFIED_OPENING_EVIDENCE = {
  // The dated soft-opening report puts ChaHalo at the county permit address.
  // A separate check found it serving by Dec. 19, and the merchant lists
  // ordering at the same address.
  // https://comingsoonproject.com/project/chahalo-santa-clara-santa-clara-39feb6/
  // https://www.fantuan.ca/en-US/store/Restaurant/us-4813245?shippingType=1
  SR0884723: {
    date: "2026-12-18",
    url: "https://www.dealmoon.com/post/3285649",
    source: "Dealmoon report on ChaHalo's December soft opening",
    venue: {
      name: "ChaHalo Santa Clara",
      address: "3385 El Camino Real",
      cityId: "santa-clara",
      cityName: "SANTA CLARA",
    },
  },
  SR0884792: {
    date: "2026-03-15",
    url: "https://www.instagram.com/p/DVz2HnDlNAJ/",
    source: "Fugetsu Market",
  },
  // The Los Altos location first served the public during its December preview.
  // https://www.sfchronicle.com/food/southbay/article/luna-mexican-kitchen-los-altos-22595324.php
  // https://www.lunamexicankitchen.com/location/los-altos/
  SR0877709: {
    date: "2026-12-16",
    url: "https://hoodline.com/2026/12/los-altos-finally-gets-a-taste-of-luna-mexican-kitchen-this-december/",
    source: "Hoodline report on LUNA Mexican Kitchen's December preview",
    venue: {
      name: "LUNA Mexican Kitchen",
      address: "145 1st Street",
      cityId: "los-altos",
      cityName: "LOS ALTOS",
    },
  },
  SR0886649: {
    date: "2026-11-20",
    url: "https://www.vegetarianhouse.com/",
    source: "Vegetarian House Vegan grand opening announcement",
    // https://www.vegetarianhouse.com/sunnyvale
    venue: {
      name: "Vegetarian House Vegan Go",
      address: "1026 W Evelyn Ave",
      cityId: "sunnyvale",
      cityName: "SUNNYVALE",
    },
  },
  // OCTÉ announced the Sunnyvale soft opening on Dec 8 after its Dec 3
  // final inspection. Its own site confirms the café's name and address.
  // https://www.octeonline.com/
  SR0886603: {
    date: "2026-12-08",
    url: "https://www.instagram.com/p/DgsqrTGmJD1/",
    source: "OCTÉ’s December 8 soft-opening announcement",
    venue: {
      name: "OCTÉ",
      address: "1627 Hollenbeck Ave",
      cityId: "sunnyvale",
      cityName: "SUNNYVALE",
    },
  },
  // The Mountain View Voice reported the Dec 12 soft opening. The
  // restaurant's homepage now lists the separate February celebration.
  // https://wingsogood.com/
  SR0884003: {
    date: "2026-12-12",
    url: "https://www.mv-voice.com/mountain-view/2026/12/10/wing-so-good-opens-saturday-bringing-asian-inspired-chicken-wings-to-mountain-view/",
    source: "Mountain View Voice report on the December 12 soft opening",
    venue: {
      name: "Wing So Good",
      address: "660 San Antonio Rd., Ste. A",
      cityId: "mountain-view",
      cityName: "MOUNTAIN VIEW",
    },
  },
  // Cityline lists the Dec 15 soft opening, Dec 16 regular hours and a
  // separate Jan 9 celebration. The county supplied the Murphy Ave address
  // before the permit disappeared from its active extract.
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0884182
  // https://openhours.com/spots/joe-the-juice-sunnyvale-269-s-murphy-ave-16555c8277
  SR0884182: {
    date: "2026-12-15",
    url: "https://www.citylinesunnyvale.com/store/joe-and-the-juice-87c370e7-92d8-439b-9159-01425fab16c4",
    source: "Cityline Sunnyvale’s Joe & The Juice soft opening announcement",
    venue: {
      name: "Joe & The Juice",
      address: "269 S Murphy Ave",
      cityId: "sunnyvale",
      cityName: "SUNNYVALE",
    },
  },
};

// Cities we care about (South Bay). SCC data uses uppercase city names.
const SOUTH_BAY_CITIES = new Set([
  "SAN JOSE", "MOUNTAIN VIEW", "SUNNYVALE", "SANTA CLARA", "CUPERTINO",
  "MILPITAS", "CAMPBELL", "SARATOGA", "LOS GATOS", "LOS ALTOS", "PALO ALTO",
  "LOS CATOS", // occasional typo in SCC data for Los Gatos
]);

// Non-restaurant facilities that nonetheless hold a county food permit, so they
// arrive in the feed looking like openings. A padel club, a senior PACE health
// center, and an office landlord's barista bar all shipped to the food radar on
// 2026-08-13 as "coming soon" restaurants. Kept separate from SKIP_PATTERNS
// because these are whole business types, not permit-line descriptors.
const NON_RESTAURANT_FACILITY = /\bPADEL\b|\bPICKLEBALL\b|\bPACE\b|\bDIALYSIS\b|SKILLED\s+NURSING|\bURGENT\s+CARE\b|\bCLINIC\b|ASSISTED\s+LIVING/i;

// ...but only when nothing in the name says "this serves the public food".
// "Pace Pizzeria", "Clinic Cafe Bakery" and "Padel Thai Kitchen" are all
// plausible restaurant names that the acronyms above would otherwise eat.
const FOOD_BUSINESS_WORD =
  /\b(RESTAURANT|CAFE|CAFF?[EÉ]|COFFEE|BAKERY|PIZZ(?:A|ERIA)|KITCHEN|GRILL|TAQUER[IÍ]A|TACO|SUSHI|RAMEN|PHO|BOBA|TEA\s+HOUSE|JUICE|DELI|BBQ|BAR\s*&\s*GRILL|BISTRO|DINER|EATERY|CREAMERY|DONUTS?|SANDWICH|NOODLE|BUFFET\s+RESTAURANT)\b/i;

// Patterns that indicate non-restaurant entries to skip. SCC uses both FENCE
// and FENCING for the same non-food site work.
const SKIP_PATTERNS = /BARISTA\s+BAR|BUFFET\s+TABLE|\bPOOLS?\b|ELEM\b|SCHOOL\b|\bAPTS?\b|\bAPARTMENTS?\b|\bCONDOS?\b|\bCONDOMINIUMS?\b|\bTOWNHOMES?\b|\bHOA\b|HOMEOWNER|COMMUNITY\s+ASSOC|MICRO KITCHEN|MODERNIZATION|MFF\b|MOBILE FOOD\b|CART\b|COMMISSARY\b|\bCATERING\b|VENDING|\bCAFETERIA\b|PANTRY\b.*LEVEL|\bPANTRY\s+ROOM\b|\bSTORAGE\s+PANTRY\b|\bLVL\s+\d|\bRELOCATION\b|CORPORATE|EXTERIOR STORAGE|BARISTA AREA|COFFEE AREA|KITCHEN UNIT|BEVERAGE UNIT|AIRPORT BLVD|SJC AIRPORT|PLTR#|\bPRO SHOP\b|\bSPA\b|\bHOT TUB\b|\bAPT\s+SPA\b|APARTMENT\s+SPA|PARK\s+SPA\b|BREAKROOM|BREAK\s+ROOM|NSVC\s+B\d|EMPLOYEE\s+LOUNGE|\bREPLASTER\b|\bENCLOSURE\b|\bBLDG\b|\bYMCA\b|\bMEETING\s+ROOM\b|\bHQ\d+\s+KITCHEN\b|\bFENC(?:E|ING)\b|\bGATES?\b|\bSECURITY\b|\bALARM\b|\bSPRINKLER\b|\bRE-?ROOF\b|\bSIGNAGE\b|\bMONUMENT\s+SIGN\b|\bPARKING\s+(LOT|GARAGE|STRUCTURE)\b|\bELEVATOR\b|\bRETAINING\s+WALL\b|\bINNOVATION\s+CAMPUS\b|\b(?:1ST|2ND|3RD|\d+TH)\s+FLOOR\b/i;

// Equipment/maintenance-only permits — not openings, just upgrades to existing places.
// Anything matching here is a re-inspection of an existing facility, not a new business.
// "ADDING <equipment>" / "NEW HOOD" / "REFRIGERATION/RACK REPLACEMENT" are the
// same equipment-only filings in a phrasing the rules below missed, and they
// shipped as coming-soon restaurants ("Thermo Fisher - Adding Counter Top Oven",
// "Red Berry New Hood", "Wfm - Stc Refrigeration/Rack Replacement"). Note the
// slash separator — the "<equipment> REPLACEMENT" rule below requires a space.
// The county also abbreviates the noun: "THE FAB -PROPOSED KITCHEN EQUIP
// UPGRADE" (110 Paseo de San Antonio) shipped as a coming-soon restaurant on
// 2026-09-15 because every EQUIPMENT rule spelled the word out. Retail POS
// (point-of-sale) remodels are the same non-opening shape — "Costco 100407 Pos
// Remodel" and "143 Pos Remodel" (both Costco warehouses) shipped the same day.
// "Panda Expreess-Minor Remodel" (1720 Story Rd) and "Supreme Donuts - Add
// Sink" (1093 Foxworthy Ave) shipped as inspections on 2026-09-16: a minor
// remodel of an existing chain unit and a single-fixture add are the same
// shape, and the ADD rule below only knew "ADDING"/"ADDITION OF".
// SCC truncates the name field, so an equipment add can lose its noun: "Happy
// Lemon Coleman Adding An" (567 Coleman Ave) shipped as an inspection on
// 2026-09-17 because "ADDING AN" had nothing after it to match. A name that
// ENDS in ADD/ADDING (+ optional article) is that truncated shape. "Silver
// Liquors - 3 Compartment Sink" shipped the same day — a sink install at an
// existing liquor store, phrased as "<n> COMPARTMENT SINK".
// A missing K in the county's "WAL-IN COOLER" is still equipment work; the
// optional K below stays bound to COOLER/FREEZER rather than a business name.
const EQUIPMENT_ONLY_PATTERNS = /\bADD(?:ING)?\s+(?:A|AN|NEW)?\s*$|\b\d\s*[-\s]?COMPARTMENT\s+SINKS?\b|\bMINOR\s+REMODEL\b|\bADD\s+(?:A\s+|NEW\s+)?(?:SINK|HOOD|OVEN|FRYER|GRIDDLE|COOLER|FREEZER|DISHWASHER)S?\b|\bEQUIP\s+(CHANGE|REPLACEMENT|INSTALL|UPGRADE|ADDITION)\b|\bKITCHEN\s+EQUIP\b|\bPOS\s+REMODEL\b|\bADD(?:ING|ITION\s+OF)\s+[\w\s]*\b(OVEN|GRIDDLE|FRYER|RANGE|STOVE|HOOD|WARMER|SINK|COOLER|FREEZER|DISHWASHER|ICE\s+MACHINE)S?\b|\bNEW\s+HOOD\b|\b(REFRIGERATION|HOOD|EXHAUST|PLUMBING|ELECTRICAL)\s*\/\s*\w+\s+(REPLACEMENT|REPAIR|UPGRADE)\b|\bRACK\s+REPLACEMENT\b|\bMOP\s+SINK\b|\bEQUIPMENT\s+(CHANGE|REPLACEMENT|INSTALL|UPGRADE|ADDITION)\b|\bUPDATED\s+KITCHEN\s+EQUIPMENT\b|\bKITCHEN\s+EQUIPMENT\b|\bMACHINE\s+(REPLACEMENT|INSTALL(?:ATION)?|CHANGE)\b|\b(SMOOTHIE|JUICE|ESPRESSO|COFFEE|DISH)\s+MACHINE\b|\bFREEZER[-\s/]COOLER\b|\bCOOLER\s*[-/]\s*FREEZER\b|\bKITCHEN\s+HOOD\b|\bEXHAUST\s+FAN\b|\bWALK?[-\s]IN\s+(COOLER|FREEZER)\b|\bOIL\s+TANK\b|\bGREASE\s+(TRAP|TANK|INTERCEPTOR)\b|\bUNDERGROUND\s+TANK\b|\bTANK\s+(INSTALL|REMOVAL|REPLACE)\b|\bHOOD\s+INSTALL\b|\bANSUL\s+SYSTEM\b|\bFIRE\s+SUPPRESSION\b|\bLIGHT(ING)?\s+(EQUIPMENT|REPLACEMENT|UPGRADE)\b|\bMINOR\s+EQUIPMENT\b|\bUNDERCOUNTER\b|\b(DISHWASHER|DISH\s*MACHINE|ICE\s+MACHINE|PREP\s+SINK)\s*$|\bEXPANSION\s*$|\bEXPANSION\b.*(EXISTING|OWNER)|\b(GRIDDLE|FRYER|RANGE|OVEN|WARMER|STOVE|REFRIGERATION|FREEZER|COOLER|DISHWASHER|HOOD|SINK|COUNTER|EXHAUST|PLUMBING|ELECTRICAL)S?\s+(UPDATE|MODIFICATION|REPAIR|REPLACEMENT|REMODEL)\b|\b(OVEN|GRIDDLE|FRYER|RANGE|STOVE|HOOD|WARMER|EQUIPMENT|KITCHEN)\s+ADDITION\b|\bWATER\s+HEATER\b/i;

// Corporate campus patterns — office cafeterias aren't public restaurants.
// "JOHNSON & JOHNSON (AURIS HEALTH) 1ST FLOOR" shipped as a coming-soon
// restaurant; the floor-descriptor rule above now catches that shape too.
// Contract corporate-dining operators are listed alongside the campuses: they
// run the cafeteria inside someone else's building, so the campus name may be
// absent or unfamiliar and the operator's name is the reliable tell.
// "Guckenheimer@Supermicro" shipped as a coming-soon restaurant on 2026-08-25.
// SR0885931 names a CrowdStrike level-six office coffee station.
// https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0885931
// County record SR0886479 lists Pinterest's level-three micro kitchen at
// 285 Sobrante Way, a Sunnyvale office building.
// https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0886479
// SR0885756 uses WDC-GO plus a building number for an office café at
// Western Digital’s Great Oaks campus.
// https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0885756
// https://www.sanjoseca.gov/home/showpublisheddocument/93256/638079901757970000#page=2
const CORPORATE_PATTERNS = /\b(PINTEREST|GOOGLE(PLEX)?|APPLE|TESLA|FACEBOOK|META|INTEL|CISCO|NVIDIA|WAYMO|MICROSOFT|AMAZON|LINKEDIN|TWITTER|SERVICENOW|PALO ALTO NETWORKS|VMW|BROADCOM|ADOBE|WALMART|YAHOO|SAMSUNG|DATABRICKS|CROWDSTRIKE|JOHNSON\s*&\s*JOHNSON|AURIS\s+HEALTH|SUPERMICRO|APPLIED\s+MATERIALS|LOCKHEED|WESTERN\s+DIGITAL|WDC-GO\s+B\d{3}|JUNIPER\s+NETWORKS)\b|\b(GUCKENHEIMER|BON\s+APP[EÉ]TIT\s+MANAGEMENT|COMPASS\s+GROUP|SODEXO|ARAMARK|EUREST|FLIK|CAFEBONAPPETIT)\b/i;

// Databricks Cityline office campus (200/250 W Washington Ave, Sunnyvale) —
// internal food facilities filed under building-code placeholder names
// ("B200 Cityline", "B250 Cityline Databricks - L2 Mk"), not public restaurants.
// SCC rotates the record ID on each re-filing (SR0883065→SR0883062,
// SR0883070→SR0883071), so a SOURCE_ID_SKIP entry can't keep up — match the
// "B### Cityline" building-code name instead. Real Cityline tenants brand
// themselves ("Philz", etc.), never "B### Cityline".
const CITYLINE_OFFICE_PATTERN = /\bB\d{2,3}\s+CITYLINE\b/i;

// Gas station brands — convenience stores at gas stations aren't restaurant openings
const GAS_STATION_PATTERNS = /\b(SHELL|CHEVRON|ARCO|MOBIL|EXXON|VALERO|BP|CIRCLE K|76 GAS|TEXACO|SINCLAIR|SUNOCO|MARATHON|PHILLIPS 66|LOVE'S|PILOT)\b/i;

// Independent fuel-station markets that carry no national brand in the permit
// name. "Sunnyvale Fast Fill Market #2" (1689 S Wolfe Rd) is the second store
// from the operator of Sunnyvale Fast Fill #1 & Gulf at 1697 S Wolfe — a pumps
// -and-snacks counter, the exact thing GAS_STATION_PATTERNS exists to drop,
// just without a brand word for it to match on.
// Reco Gas & Mini Mart (SR0876225) is a store with no food preparation.
// https://stgencep.sccgov.org/sccdineout/INSPECTIONREPORT_DARL1PVAK.pdf
const FUEL_MART_PATTERNS = /\bFAST\s*FILL\b|\bGAS\s*(?:&|AND)\s*(?:WASH|MINI[ -]?MART)\b|\bFUEL\s+(?:MART|STOP|CENTER)\b|\bTRUCK\s+STOP\b/i;

// Large-venue concessions — stands inside a stadium, arena, convention center,
// or amphitheatre file health permits but aren't neighborhood restaurants: you
// can only reach them with an event ticket. Same reasoning as the corporate
// cafeteria filter. Matched against the venue name (e.g. "Levis Stadium B143",
// "Santa Clara Convention Center Refresh").
// A numbered multiplex ("Mountain View Cinema 16", SR0886581, 2026-11-13) is a
// movie theater's concession stand, not a place readers go to eat.
// SR0885112 uses Cinemark's theater number 00440 at 1010 Great Mall Drive.
// https://ir.cinemark.com/sec-filings/all-sec-filings/content/0000950123-10-023033/d71326exv10w6wc.htm
const VENUE_CONCESSION_PATTERNS = /\bLEVI'?S?\s+STADIUM\b|\bCONVENTION\s+CENTER\b|\bSAP\s+CENTER\b|\bPAYPAL\s+PARK\b|\bAVAYA\s+STADIUM\b|\bSHORELINE\s+AMPHITHEATRE?\b|\bCINEMAS?\s+\d+\b|\bCINEMARK\b|^CUSA\s*#\s*\d+\b.*\bCONCESSIONS?\b/i;

// Venue/transit addresses — some concessions carry a plain food name (e.g.
// "Bad Egg / Pizza My Heart") so only the SITE ADDRESS reveals they're inside an
// airport terminal or a stadium. Match those against the location, not the name.
// Raw SCC site_location abbreviates "Boulevard" as "BL" (e.g. "1701 AIRPORT BL
// SPC B2990" = SJC terminal), so match AIRPORT BL with the VD optional.
const VENUE_ADDRESS_PATTERNS = /\bAIRPORT\s+BL(?:VD)?\b|\bSJC\b|\bTERM(INAL)?\s+[A-Z0-9]\b|MARIE\s+P\.?\s+DEBARTOLO/i;

// Manual blurb overrides keyed by sourceId — these survive AI regeneration
// Use when AI-generated blurbs are generic or when we have specific local knowledge
// Sourceid → preferred display name. Use when SCC's spelling/capitalization
// doesn't match the brand (e.g. "SWEET GREENS" plural → "sweetgreen" actual chain).
const NAME_OVERRIDES = {
  // Valley Fair confirms the brand and suite 2666. Its announcement gives no opening date.
  // https://www.westfield.com/en/united-states/valleyfair/news/a-sweet-new-beginning-royce-chocolate-grand-opening/141108
  "SR0885031": "ROYCE' Chocolate Valley Fair",
  "SR0883101": "DuoDuo Snacks", // https://www.duoduoglobal.com/storelist
  "SR0884723": VERIFIED_OPENING_EVIDENCE.SR0884723.venue.name,
  "SR0885370": "aL chocoLat Boutique", // https://alchocolatboutique.com/
  "SR0885760": "ARYA Santa Clara", // https://www.aryasantaclara.com/
  "SR0881648": "sweetgreen",
  "SR0884058": "Hikalogy Cake & Desserts", // https://eservices.sccgov.org/FacilityInspection/Home/ShowDetail/PR0304167
  "SR0881910": "CoCo Ichibanya Curry House",
  "SR0884144": "Qamaria Yemeni Coffee", // SCC record truncates name to "...Coffee Ti"
  "SR0884719": "FujiSan Sushi @ Tawa1702",
  "SR0883776": "Auntea Jenny", // https://aunteajenny.us/discover.html
  "SR0886162": "Wagyu Factory", // https://wagyufactory.com/project/mountain-view/
  "SR0886676": "juice co. LG", // https://www.juicecolg.com/
  "SR0886584": "Campus Burgers", // https://campusburgers.com/locations
  // The November 23, 2026 trade-name filing gives the spelling and the First Street address.
  // https://www.postrecord.news/LegalNotices/SJR-2026-11-23.pdf#page=5
  "SR0885766": "Amudham Indian Veg Restaurant",
  "SR0886085": "MIXT", // https://www.mixt.com/locations/
  "SR0886649": VERIFIED_OPENING_EVIDENCE.SR0886649.venue.name,
  "SR0884003": VERIFIED_OPENING_EVIDENCE.SR0884003.venue.name,
  "SR0882351": "Chef Zhao Kitchen", // https://chefzhaokitchen.com/
  "SR0883898": "L&L Hawaiian Barbecue", // https://www.hawaiianbarbecue.com/locations/campbell
  "SR0886603": VERIFIED_OPENING_EVIDENCE.SR0886603.venue.name,
  "SR0877709": VERIFIED_OPENING_EVIDENCE.SR0877709.venue.name,
  // County permit says "Teriyaki City Cafe." The plaza directory names its tenant.
  // https://www.regencycenters.com/property/detail/90016/Snell-Branham-Plaza
  "SR0885067": "Teriyaki City Grill",
  // The council identifies Ada's Café as the selected operator. Qualify the
  // name with the venue so the photo lookup uses the Los Altos site.
  // https://www.losaltosca.gov/Archive.aspx?ADID=1390
  "SR0884385": "Ada's Café (Los Altos Community Center)",
  // Great Mall's own directory supplies the brand spelling and coming-soon status.
  // https://www.simon.com/mall/great-mall/stores/th-sugarcane-juice
  "SR0885853": "TH Sugarcane & Juice",
};

const BLURB_OVERRIDES = {
  "SR0884723": "The Santa Clara tea shop began its soft opening on December 18.",
  "SR0886649": "Vegan pickup and delivery only from Sunny's Food Hub.",
  "SR0884003": "Soft opening with a limited menu of Asian-inspired chicken wings.",
  "SR0886603": "The Hollenbeck Avenue café serves specialty coffee and brunch.",
  "SR0877709": "The Los Altos restaurant began a limited dining preview on December 16.",
  // The company's site identifies a coffee roaster. The county filing gives this address.
  // https://www.coffeeandwaterlab.com/
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0885983
  "SR0885983": "Coffee business planned for Calle Del Sol in Santa Clara.",
  "SR0886600": "County records show a restaurant planned at 374 South First Street in San José.",
  "SR0885766": "The county approved plans for a vegetarian Indian restaurant on North First Street.",
  // The county plan approval identifies the concept and address for this branch.
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0883952
  "SR0883952": "County records show plans for a Brazilian steakhouse on Blossom Hill Road in San José.",
  // Permit filings whose name gave the model nothing to go on, so it invented a
  // cuisine anyway — "Anne Doan" (an applicant's name) came out as "Vietnamese
  // restaurant". Pinned to location-only until someone confirms the concept.
  // See CUISINE_INFERENCE_RULE for the upstream guard.
  "SR0884033": "Restaurant opening on Lafayette St in Santa Clara.",
  "SR0884919": "Food business coming to Service St in San Jose.",
  "SR0884963": "Restaurant on S Central Ave in Campbell.",
  "SR0885456": "Fish-focused eatery opening on S De Anza Blvd in Cupertino.",
  "SR0883695": "Latin and Asian concept coming to Homestead Rd in Santa Clara.",
  "SR0881648": "Sweetgreen opens at El Paseo de Saratoga — salads, grain bowls, and warm plates. Soft opening May 15–16, official launch May 19.",
  // D55: El Paseo de Saratoga is a shopping plaza IN SAN JOSE — the model
  // kept reading "Saratoga" off the plaza name and writing "in Saratoga",
  // same trap as SR0881648 above.
  "SR0884724": "Gelato shop opening at El Paseo de Saratoga in San Jose.",
  // The landlord confirms the concept and coming-soon status; the county
  // confirms the site. Neither verifies a wine count or nightly live music.
  // https://www.simon.com/mall/stanford-shopping-center/stores/cedar-and-sage
  // https://www.paloalto.gov/Departments/Planning-Development-Services/Current-Planning/Projects/180-El-Camino-Real-Cedar-and-Sage
  "SR0879467": "Bistro and lounge planned at Stanford Shopping Center in Palo Alto.",
  "SR0883252": "Popular Yemeni coffee chain expanding to downtown San Jose — cardamom-spiced brews and pastries.",
  "SR0883251": "Yemeni coffee and pastries in downtown San Jose — mezzanine-level location at 1 E San Fernando St.",
  "SR0880573": "Molly Tea opening a second South Bay location at Rivermark Plaza in Santa Clara.",
  "SR0884317": "Molly Tea's Stevens Creek location — bubble tea and snacks in Cupertino's Stevens Creek corridor.",
  "SR0885067": "Teriyaki restaurant planned for Snell & Branham Plaza.",
  "SR0884385": "Nonprofit café that offers work and training to people with disabilities.",
  // April 2026 opened
  "SR0880717": "Dairy Queen opens on S Winchester Blvd in Campbell — ice cream, Blizzards, and fast food.",
  "SR0880767": "Dough Zone opens at 1875 S Bascom Ave in Campbell — Taiwanese dumplings and buns, second South Bay location.",
  "SR0878726": "T&T Supermarket — a major Canadian Asian grocery chain — opens its Westgate Mall location, bringing fresh produce, seafood, and imported Asian goods to West San Jose.",
  "SR0884181": "Health-focused cafe and restaurant inside Bay Club Santa Clara — smoothies, salads, and fresh meals for members and guests.",
  "SR0876717": "Ramen and Japanese comfort food at 180 S. Market St in downtown San Jose.",
  "SR0877677": "Filipino fast-food chain known for Chickenjoy fried chicken and Jolly Spaghetti — new South San Jose location.",
  "SR0882706": "New Cupertino Whole Foods at 20955 Stevens Creek Blvd — long-awaited grocery anchor for the Stevens Creek corridor.",
  "SR0882358": "New Milpitas location for the popular chicken sandwich chain at 755 E Calaveras Blvd.",
  "SR0882635": "North Indian sweets, snacks, and vegetarian food from the century-old New Delhi-based chain — first Sunnyvale location.",
  "SR0883358": "Robotic smoothie kiosk at Grant Rd and El Camino Real in Mountain View.",
  "SR0883588": "Korean braised pork knuckle specialist at El Camino Real in Santa Clara.",
  "SR0876718": "Boba tea and Japanese-inspired drinks near South First Street in downtown San Jose.",
  "SR0883940": "Coffee and tea shop at S Winchester Blvd in San Jose's Cambrian neighborhood.",
  "SR0882015": "Modern brunch bistro from Bloom Eatery (Santa Clara) — inventive breakfast dishes, hearty lunches, and seasonal cocktails in downtown San Jose.",
  "SR0879599": "Taiwanese tea and light food in Milpitas.",
  "SR0884051": "Boba tea shop at San Antonio Rd in Mountain View.",
  // Coming soon — April 2026
  "SR0884326": "Pizza shop coming to Alum Rock Ave in East San Jose.",
  "SR0884064": "Boba tea shop coming to Camden Ave in South San Jose.",
  "SR0884383": "Grocery Outlet discount grocery — coming to Homestead Rd in Santa Clara.",
  "SR0884339": "Heytea — a popular Chinese tea chain known for fresh fruit teas — opening at Barber Ln in Milpitas.",
  "SR0884243": "Toastique — upscale avocado toast and cold-pressed juice bar — opening downtown San Jose on W Santa Clara St.",
  "SR0880648": "Crepe Shibuya — Japanese-style street crepes — coming to Ranch Dr in Milpitas.",
  "SR0880855": "Johnny Donuts coming to Santana Row area — handcrafted doughnuts and coffee at Olin Ave.",
  "SR0884604": "Sushi restaurant opening at 15650 Los Gatos Blvd in Los Gatos.",
  "SR0880082": "Seafood restaurant focusing on crab dishes, now open at 625 Coleman Ave in San Jose.",
  "SR0884303": "Boba tea shop opening at De Anza Blvd in Cupertino's shopping district.",
  "SR0884106": "Japanese restaurant opening at 10445 S De Anza Blvd in Cupertino.",
  "SR0884217": "Breakfast and brunch spot at 545 San Antonio Rd in Mountain View.",
  "SR0879164": "Seafood restaurant at E Calaveras Blvd in Milpitas.",
  "SR0884293": "Classic American BBQ chain with smoked meats — returning to San Jose at 61 Curtner Ave.",
  "SR0883509": "Tisane tea house opening a new location at 2980 E Capitol Expwy in San Jose.",
};

// Source IDs to explicitly skip — non-public venues, existing restaurants with equipment-only permits, etc.
const SOURCE_ID_SKIP = new Set([
  // The county's sixth-floor coffee corner filing is at Google's office building.
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0881576
  // https://sunnyvaleca.legistar.com/LegislationDetail.aspx?FullText=1&GUID=5FE99DAA-725E-4E8B-AABB-779B7D4EA009&ID=6576467
  "SR0881576",
  // Gao's was operating at 1741 N Milpitas Blvd before this final inspection.
  // https://eservices.sccgov.org/FacilityInspection/Home/ShowDetail/PR0370189
  "SR0884184",
  // Chef Zhao Kitchen at 2180 W Bayshore Road, suite 120, had routine
  // inspections in 2025 and July 2026 before the November plan-check final.
  // https://eservices.sccgov.org/FacilityInspection/Home/ShowHistory/PR0423988
  "SR0882351",
  // Both facilities already operated at the same address. The county lists
  // a change of ownership on the date of each plan-check final.
  // https://eservices.sccgov.org/FacilityInspection/Home/ShowDetail/PR0304167
  "SR0884058", // Hikalogy Cake & Desserts, Santa Clara
  // https://eservices.sccgov.org/FacilityInspection/Home/ShowDetail/PR0304298
  "SR0885856", // A New Sunrise Cafe, San José
  // Danacious had a routine inspection at 650 Barber Lane on September 23, 2026.
  // https://eservices.sccgov.org/facilityinspection/Home/ShowHistory/PR0365696
  "SR0886612",
  // HEYTEA at 1628 Hostetter Road, suite H, had routine inspections in 2025 and 2026.
  // https://eservices.sccgov.org/facilityinspection/Home/ShowDetail/PR0377119
  "SR0886919",
  // The county describes this as adding crepes to the existing CREAM at suite 102.
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0886857
  // https://www.cupertino.gov/files/assets/city/v/1/our-community/documents/cupertino-fy2122-stormwate.pdf#page=38
  "SR0886857",
  // CuanYue Malatang was operating at 150 W El Camino Real before this plan.
  // https://eservices.sccgov.org/FacilityInspection/Home/ShowDetail/PR0365589
  // https://www.cuanyuemalatangca.com/contact-us/
  "SR0886580",
  // BitterBuck had a routine inspection at 30 E Santa Clara St, suite 170,
  // on September 11, 2026, before this December 16 plan approval.
  // https://eservices.sccgov.org/FacilityInspection/Home/ShowDetail/PR0307797
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0887073
  "SR0887073",
  // Both San José restaurants had county inspections at these sites before
  // the December 15, 2026 plan check finals.
  // McDonald's, 1869 Camden Ave, August 18, 2025.
  // https://stgencep.sccgov.org/sccdineout/INSPECTIONREPORT_DA0VRP9AX.pdf
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0879896
  "SR0879896",
  // Sticky Rice Thai, 50 Skyport Dr, Ste 20, September 23, 2026.
  // https://eservices.sccgov.org/FacilityInspection/Home/ShowDetail/PR0371594
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0886486
  "SR0886486",
  // Libbie Events runs a catering service and private event space on The Alameda.
  // https://www.libbieevents.com/about-us/
  "SR0879034",
  // Tacos Genesis passed routine inspections at 2868 Story Road in 2025
  // and on August 14, 2026, before the December 10 tenant improvement approval.
  // https://eservices.sccgov.org/FacilityInspection/Home/ShowDetail/PR0301242
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0886833
  "SR0886833",
  // Mala Town at 1350 Grant Road, unit 6, passed a routine county inspection
  // on December 1, 2026, before the plan approval for units 6 and 7.
  // https://eservices.sccgov.org/FacilityInspection/Home/ShowDetail/PR0302116
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0887045
  "SR0887045",
  // Matcha Town passed a routine county inspection at this same suite on
  // November 3, before the December 9 tenant-improvement plan approval.
  // https://eservices.sccgov.org/FacilityInspection/Home/ShowDetail/PR0350114
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0885461
  "SR0885461",
  // Griffis South Bay at 501 Murphy Ranch Road is an apartment community.
  // https://griffisresidential.com/property/south-bay/
  "SR0878709",
  // Império Gaúcho takes dining reservations at the same Mountain View address.
  // https://www.imperiogauchousa.com/contact-us
  // https://www.opentable.com/r/imperio-gaucho-brazilian-steakhouse-mountain-view
  "SR0884822",
  // The county inspected Tortas Ahogadas Atemajac at 1535 S Winchester
  // in August. The December plan approval misspells the name as ATEMJAC.
  // https://eservices.sccgov.org/facilityinspection/Home/ShowDetail/PR0301391
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0885800
  "SR0885800",
  // The pavilion mobile bar is a satellite of Three Sisters, already open
  // at San Pedro Square Market. Exclude only this permit.
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0886984
  // https://www.sanjose.org/listings/three-sisters-bar
  // https://www.threesistersbar.com/
  "SR0886984",
  // Hearth BBQ was already operating at this address before the December
  // permit approval. The county's routine inspection was June 18, 2026.
  // https://eservices.sccgov.org/FacilityInspection/Home/ShowDetail/PR0431208
  "SR0886680",
  // Urban Grill's 2022 plan was finalized in December 2026. The county
  // recorded a routine inspection at the same address in March 2024.
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0867819
  // https://stgencep.sccgov.org/sccdineout/INSPECTIONREPORT_DAGVCLY0M.pdf
  "SR0867819",
  // Tenant improvements at operating businesses. Match the permit IDs so a
  // separate opening at another branch remains eligible.
  // County inspections show the diner was already operating at this address.
  // https://eservices.sccgov.org/FacilityInspection/Home/ShowDetail/PR0303560
  "SR0886460",
  // A Bite of Wyoming already serves diners at 2227 Alum Rock Ave.
  // https://www.sanjose.org/listings/bite-wyoming
  "SR0886822",
  // County records identify this café rework address as Apple IL-4.
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0845400
  "SR0884416",
  "SR0885671", // https://www.bcmidtown.com/location/the-breakfast-club-at-midtown-san-jose/
  // CQ Taste was already operating in suite 101B before this plan approval.
  // https://eservices.sccgov.org/FacilityInspection/Home/ShowDetail/PR0433496
  "SR0885918",
  // The Farm at 2450 Park Blvd was operating before this tenant improvement.
  // https://eservices.sccgov.org/FacilityInspection/Home/ShowDetail/PR0302117
  "SR0886526",
  // The county inspected the existing Bzz Clay Pot in 2025 and documented equipment work.
  // https://stgencep.sccgov.org/sccdineout/INSPECTIONREPORT_DA0VLDDRB.pdf
  "SR0881969",
  "SR0885984", // https://www.umetea.com/en/stores (2215 The Alameda)
  "SR0886043", // https://stgencep.sccgov.org/sccdineout/INSPECTIONREPORT_DAI7XMYNU.pdf
  "SR0886237", // Sweetgreen, 261 Hamilton Ave: https://eservices.sccgov.org/FacilityInspection/Home/ShowDetail/PR0423462
  "SR0886435", // Ulas Enterprises is operating as Sultan's Kebab: https://www.saratogachamber.org/dining
  "SR0886514", // Habibiz posts operating hours for 262 E Santa Clara St: https://habibizfood.com/contact-us/
  // Freezn Scoopz at 4072 Monterey Rd had customer visits in October, before
  // this plan approval. https://maps.google.com/?cid=1714788890550434867
  "SR0885829",
  "SR0886386", // HL Peninsula already serves diners at 136 Ranch Dr: https://www.hlpeninsula.com/locations
  "SR0886326", // Varahi already serves diners at 2095 N Capitol Ave E: https://www.varahirestaurant.com/
  // The county inspected Apni Royal Kitchen at 127 Dixon Rd on September 25,
  // before approving its tenant-improvement plan on October 28.
  // https://eservices.sccgov.org/FacilityInspection/Home/ShowDetail/PR0330010
  "SR0886747",
  "SR0884388", // Bothaus at 278 Castro St is a robotics space: https://www.sudo.ai/bothaus
  // JapaCurry lists its Naglee Park restaurant at 505 E San Carlos St. Its
  // plan record uses the nearby 7-Eleven address, 284 S 11th St.
  // https://www.japacurry.net/locations
  // https://stgencep.sccgov.org/sccdineout/INSPECTIONREPORT_DASPD8TOY.pdf
  "SR0885275",
  // Reviewed Nov 3, 2026: a county plan-check record alone does not establish
  // a public food venue. Keep exact exclusions rather than banning LLC names.
  "SR0883235", // Rutherford Month Vista: Station 245 apartments at 245 Bush St.
  // https://www.rutherfordliving.com/apartments/ca/mountain-view/bush-st-2/
  "SR0886077", // 1015 Marketplace: Google-owned Masa Cafe at 1015 Joaquin Rd.
  // County inspection: https://stgencep.sccgov.org/sccdineout/INSPECTIONREPORT_DAAE2OF2E.pdf
  "SR0885986", // Elite Multiservices: no primary evidence of a public food business.
  // Project Meridian B is an office-campus food-service buildout at 370 Ellis St.
  // The county's companion filings name catering prep and food-service stations.
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0884941
  "SR0886333",
  "SR0886334",
  "SR0886335",
  // FujiSan's grocery kiosk permit is at Vallarta's operating store at 2179 Monterey Rd.
  // https://vallartasupermarkets.com/store-locations/san-jose-california/
  // https://www.fujisansushi.com/join-us/become-a-location/grocery/
  "SR0886903",
  // Alpha X is a tenant-improvement filing. City records at this address show
  // existing office and kitchen work, with no verified public Alpha X opening.
  // https://www.losaltosca.gov/ArchiveCenter/ViewFile/Item/1875
  // https://www.losaltosca.gov/ArchiveCenter/ViewFile/Item/1896
  "SR0881355",
  // Target's own location and grocery pages confirm this operating store at
  // 95 Holger Way. Its October 8 plan approval is not a new grocery opening.
  // https://www.target.com/sl/san-jose-north/2581/grocery
  "SR0879489",
  // The same store's Starbucks is already operating, with posted daily hours.
  // Its separate plan approval also does not establish a new cafe opening.
  // https://www.target.com/sl/san-jose-north/2581/starbucks
  "SR0879490",
  // Sunnyvale's official mobilehome-park map lists Casa de Amigos at this
  // permit's 1085 Tasman Dr address; it is not a public restaurant opening.
  // https://www.sunnyvale.ca.gov/home/showpublisheddocument/2950/637822754904930000
  "SR0885980",
  "SR0881556", // Palo Alto Central — apartment complex amenity kitchen, not a public restaurant
  "SR0884332", // XPP Claypot — existing restaurant at 20950 Stevens Creek; permit is for new equipment only
  "SR0883385", // SAP Center Phase Concession — arena concession permit, not a public restaurant opening
  "SR0883386", // SAP Center South Concourse Bar — arena bar permit, not a public restaurant opening
  "SR0883387", // SAP Center Press Box Kitchenette — arena internal kitchen, not a public restaurant opening
  "SR0883017", // Villa Sport Fitness - Whirlpool #1 — gym equipment permit, not a food opening
  "SR0883020", // Villa Sport Fitness - Whirlpool #2 — gym equipment permit, not a food opening
  "SR0879553", // Autochlor Dishwasher — commercial dishwasher service company, not a restaurant
  "SR0883371", // Byte Coolers (Terminal B) — airport terminal concession, not a public SB restaurant
  "SR0883372", // Byte Coolers (Terminal B) — airport terminal concession, not a public SB restaurant
  "SR0884107", // Indoor Food Facility For Cbre — corporate cafeteria at 4353 N First St, not public
  "SR0881676", // Walmart Nsvc B4 Breakrooms — employee break rooms at Walmart, not a public restaurant
  "SR0883046", // Life Time Fitness - Santana Row — gym with internal food facility, not a standalone restaurant
  "SR0884858", // Ice Cream Machine Installation — equipment supplier/installer permit at 19409 Stevens Creek Blvd, not a food venue
  "SR0883070", // B250 Cityline Databricks — office cafeteria in Databricks' Cityline Sunnyvale building (250 W Washington), not a public restaurant
  "SR0883065", // B200 Cityline — same Databricks Cityline campus (200 W Washington); building-code permit placeholder, not a public restaurant name
  // Quan The Am Temple’s existing kitchen at 1315 McLaughlin Ave.
  // https://stgencep.sccgov.org/sccdineout/INSPECTIONREPORT_DA7XGIAEL.pdf
  "SR0886635",
  // Re-inspections of long-standing chain locations — surfaced because we dropped the elapsed-time filter.
  // Add to this list when triaging false positives surfaced by the script.
  "SR0876482", // E-FOGO DE CHAO SJ — existing Santana Row location since ~2014 (8800+ Yelp reviews), re-inspection
  "SR0878576", // E-THE MELT (Stanford Shopping Center) — existing chain location, façade/signage update (Palo Alto ARB)
  "SR0885861", // The Province, 1788 N First St — existing restaurant taking reservations at theprovincesj.com
  "SR0883855", // Naisnow Tea & Bakery, 19600 Vallco Pkwy — county inspection history predates this plan approval
  "SR0885542", // The Vesper, 394 E Campbell Ave — existing bar with reservations and years of service
  // ID Cafe operated in suite 103 by July 2025, according to county inspection history.
  // https://stgencep.sccgov.org/sccdineout/INSPECTIONREPORT_DAZQYJSKD.pdf#page=1
  "SR0885035",
  // (SR0881648 Sweetgreen El Paseo de Saratoga IS a real new opening — see BLURB_OVERRIDES)
  // The permit names a central production kitchen. Gelataio lists its shops separately.
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0881714
  "SR0881714",
]);

// Map city names to our city IDs
const CITY_ID_MAP = {
  "SAN JOSE": "san-jose",
  "MOUNTAIN VIEW": "mountain-view",
  "SUNNYVALE": "sunnyvale",
  "SANTA CLARA": "santa-clara",
  "CUPERTINO": "cupertino",
  "MILPITAS": "milpitas",
  "CAMPBELL": "campbell",
  "SARATOGA": "saratoga",
  "LOS GATOS": "los-gatos",
  "LOS CATOS": "los-gatos", // typo
  "LOS ALTOS": "los-altos",
  "PALO ALTO": "palo-alto",
};

/**
 * Clean a business name:
 * - Strip leading "E-" (electronic submission prefix)
 * - Strip trailing permit artifact suffixes (e.g., "- 3 Comp Sink Install", "- TI")
 * - Title case
 * - Trim trailing generic suffixes like "TENANT IMPROVEMENT"
 */
// Misspellings and brand casings that arrive from the county feed. Keep each
// entry anchored to a word boundary so a substring never rewrites a real name.
const NAME_TYPO_FIXES = [
  [/\bBlossim\s+Hill\b/gi, "Blossom Hill"],
  [/\bChahalo\b/g, "ChaHalo"],
  [/\bChick[-\s]?Fil[-\s]?A\b/gi, "Chick-fil-A"],
  [/^Coffee And Water Lab$/, "Coffee & Water Lab"], // https://www.coffeeandwaterlab.com/
  [/^Joe And The Juice\b/i, "Joe & The Juice"], // https://www.joejuice.com/
  // All-caps chain brands that title-casing flattens ("IHOP" → "Ihop").
  [/\bIhop\b/g, "IHOP"],
  [/\bKfc\b/g, "KFC"],
];

export function cleanName(raw) {
  if (!raw) return null;
  let s = raw.trim();

  // Strip electronic submission prefix
  s = s.replace(/^E-\s*/i, "").trim();

  // Strip the leading "RTI" permit-type code (Restaurant Tenant Improvement).
  // Same jargon the "- Restaurant T.I." suffix rule below removes, just filed
  // in front of the name: "RTI K107 BAYBAJA KITCHEN", "RTI -HOME BOWL NOODLE".
  // Requires a following word so a real name is never swallowed whole.
  s = s.replace(/^RTI\b[\s-]*(?=\S)/i, "").trim();

  // Same code spelled out in front of the name: "E-RESTAURANT TI - ALPHA X"
  // (1019 N San Antonio Rd, Los Altos) published with "Restaurant Ti - " still
  // attached. Only stripped when a real name follows, so the bare-placeholder
  // check below still nulls out a name that is nothing but the permit type.
  s = s.replace(
    /^(?:RESTAURANT|KITCHEN|FOOD)\s+T\.?\s?I\.?\s*[-–]\s*(?=\S)/i,
    "",
  ).trim();

  // Strip leading food-hall stall codes ("K107 BAYBAJA KITCHEN",
  // "K115-MUMBAI EXPRESS" at 1026 W Evelyn Ave in Sunnyvale). The unit is
  // already carried in the address, so in the name it just reads as noise.
  // Requires a following letter so a code-only name is never emptied out.
  s = s.replace(/^K\d{2,3}\s*[-–]?\s*(?=[A-Za-z])/i, "").trim();

  // If the whole thing is a generic tenant improvement placeholder, return null
  if (/^(RESTAURANT\s+)?TENANT\s+IMPR(OVEMENT)?(\s+\d+)?$/i.test(s)) return null;
  // Abbreviated spelling of the same placeholder ("RESTAURANT TI", "FOOD T.I.").
  if (/^(?:RESTAURANT|KITCHEN|FOOD)\s+T\.?\s?I\.?(\s+\d+)?$/i.test(s)) return null;

  // Strip trailing permit artifact suffixes like "- 3 Comp Sink Install", "- TI", "- Remodel", "- Hood Install"
  s = s.replace(/\s+-\s+\d+\s+Comp\s+Sink.*$/i, "").trim();
  // The qualifier prefix ("Restaurant T.I.", "Kitchen Remodel") and the dotted
  // "T.I." spelling both occur in the county feed — "Hotel De Anza - Restaurant
  // T.I." published with the permit jargon still attached to the venue name.
  s = s.replace(/\s+-\s+(?:Restaurant\s+|Kitchen\s+|Food\s+)?(T\.?I\.?|Tenant\s+Impr(?:ovement)?|TI|Remodel|Hood\s+Install|Plumbing|Electrical|Fire\s+Suppression|Grease\s+Trap|Ansul|Ventilation|Sprinkler|Build[-\s]?Out|Buildout|Renovation|Expansion|Addition|Alteration|Conversion|New\s+Construction|Plan\s+Check|Permit|Install|Upgrade|Oil\s+Tank|Grease\s+Tank|Underground\s+Tank|Tank\s+Install|Tank\s+Removal|Tank\s+Replace|Lvl|Level|Lgt|Light|Concession(\s+\w+)?)(\s+\d+)?$/i, "").trim();

  // The tenant-improvement jargon also arrives with no dash separator
  // ("Momokitty Life Store T.I."). Only the unambiguous forms are stripped
  // bare — "Remodel"/"Renovation" can be part of a real venue name, so those
  // stay behind the dash-anchored rule above.
  s = s.replace(/\s+(T\.I\.?|Tenant\s+Impr(?:ovement)?)\s*$/i, "").trim();

  // The undotted spelling too ("E-TINY CROISSANTERIE TI"). The dotted rule
  // above requires the period, and the dash-anchored rule requires a separator,
  // so a bare trailing "TI" survived both and shipped on the card. Guarded on
  // two or more words remaining so a short real name whose last word happens to
  // be "Ti" ("Pho Ti") is never truncated to a single word.
  s = s.replace(/\s+TI\s*$/i, (match, offset) => (
    s.slice(0, offset).trim().split(/\s+/).length >= 2 ? "" : match
  )).trim();

  // Strip trailing equipment-only descriptors without dash separator (e.g. "Chick Fil A Oil Tank",
  // "El Pulgarcito Mini Market Limited Food Prep Area")
  s = s.replace(/\s+(Oil\s+Tank|Grease\s+Tank|Underground\s+Tank|Tank\s+Install|Tank\s+Removal|Grease\s+Trap\s+Install|Kitchen\s+Hood|Hood\s+Install|Ansul\s+System|Fire\s+Suppression\s+System|Minor\s+Equipment\s+Change|Machine\s+Replacement|Equipment\s+Change|Equipment\s+Replacement|Equipment\s+Install|Equipment\s+Upgrade|New\s+Equipment|Gas\s+Stove|Lgt|Light\s+Equipment|New\s+Build|New\s+Food\s+Facility|(?:Limited\s+)?Food\s+Prep(?:aration)?\s+Area)\s*$/i, "").trim();

  // The county also files the permit's *purpose* as a bare trailing word with no
  // dash and no qualifier: "Relish Cafe Equipment" (350 Ellis St, Mountain View)
  // and "Be Hai Que Nha Restaurant Improvement" (4126 Monterey Rd, San Jose) both
  // shipped as coming-soon business names on 2026-08-28. The dash-anchored rule
  // needs a separator and the equipment rule above only matches two-word forms
  // ("Equipment Change", "New Equipment"), so the bare nouns survived both.
  // Guarded on two or more words remaining so a real name whose last word is
  // "Equipment" is never reduced to a single token.
  s = s.replace(
    /\s+(?:Restaurant\s+|Kitchen\s+|Food\s+|Facility\s+)?(?:Equipment|Improvements?)\s*$/i,
    (match, offset) => (s.slice(0, offset).trim().split(/\s+/).length >= 2 ? "" : match),
  ).trim();

  // Strip "Phase [noun]" permit phase descriptors (e.g. "Phase Concession", "Phase 1 Construction")
  s = s.replace(/\s+Phase\s+(Concession|Construction|Renovation|Buildout|Build\s*Out|Install|Equipment|Remodel|Plumbing)\s*$/i, "").trim();

  // Strip " At [Venue City]" location descriptors — e.g. "Blendid At City Sports Mountain View"
  // These appear when a kiosk is located inside another business
  s = s.replace(/\s+At\s+.+\b(San Jose|Palo Alto|Mountain View|Sunnyvale|Santa Clara|Cupertino|Milpitas|Campbell|Saratoga|Los Gatos|Los Altos|Almaden|Berryessa|Cambrian|Willow\s+Glen|Evergreen|Alum\s+Rock|Japantown)\b.*$/i, "").trim();

  // Also strip " At [Host Venue]" when the suffix is a known host-business
  // keyword without a trailing city — covers cases like "Blendid At City Sports"
  s = s.replace(/\s+At\s+(City\s+Sports|Walmart|Costco|Target|Whole\s+Foods|Safeway|Stanford\s+Mall|Valley\s+Fair|Westfield|Santana\s+Row).*$/i, "").trim();

  // Strip trailing plan-check / permit codes ("Pc03", "Pc 03", "Pc-03"), with an
  // optional redundant city name in front ("Kaizen Lounge San Jose Pc03" →
  // "Kaizen Lounge"). These are SCC filing artifacts, not part of the name.
  s = s.replace(/\s+(San Jose|Palo Alto|Mountain View|Sunnyvale|Santa Clara|Cupertino|Milpitas|Campbell|Saratoga|Los Gatos|Los Altos)?\s*\bPc\s*-?\d+\s*$/i, "").trim();

  // Strip trailing business-entity suffixes ("K108 Hey Noodle LLC" → "Hey
  // Noodle"). These are filing-entity artifacts on the permit, not how the
  // restaurant brands itself. Restaurants effectively never display a trailing
  // LLC/Inc/Corp, so this is safe; leave "Co." alone (real names like "Brewing Co.").
  s = s.replace(/\s+(LLC|L\.L\.C\.|Inc\.?|Incorporated|Corp\.?|Corporation)\s*$/i, "").trim();

  // A bare trailing number can be part of the business name, not an address
  // or permit code: SCC's "FIESTA DEL MAR-DUMPLING 101" is at 735 Villa St.
  // Preserve it; only the explicitly identified filing suffixes above are noise.

  // Strip trailing punctuation left behind by an empty or truncated permit
  // field — a hanging dash ("B250 Cityline Databricks -") or a dangling comma
  // where SCC cut the name short ("Cosa Fai,"). No real name ends in either.
  s = s.replace(/\s*[-–,;]\s*$/, "").trim();

  // Strip parenthetical garbage (airport permit codes, unit numbers embedded in name)
  s = s.replace(/\s*\(Unit\s+[A-Z0-9-]+[^)]*\)/gi, "").trim();
  s = s.replace(/\s*\([^)]*(?:Pltr|Airport|Terminal)[^)]*\)/gi, "").trim();

  // If name still contains "Tenant Improvement" (wasn't caught above), skip
  if (/tenant improv/i.test(s)) return null;

  // If the "name" is just a street address (digits + street words ending in a
  // street type), it's a permit-data placeholder — the actual business name
  // wasn't on the filing. Skip rather than display "14612 Big Basin Wy" as
  // a restaurant. The trailing group also accepts truncated street-type
  // fragments (SCC truncates the name field at ~20 chars: "4988 Great American
  // Pkwy" → "4988 Great American P"). Anchored to a leading street number, so
  // real names that merely start with a digit ("7 Leaves Cafe", "99 Ranch
  // Market") never match — they end in a business word, not a street fragment.
  if (/^\d+\s+[\w.\s]+?\s+(St|Street|Ave?|Avenue|Way|Wa?y?|Rd|Road|Blvd?|Blv|Boulevard|Dr|Drive|Ct|Court|Ln|Lane|Cir?|Circle|Pl|Place|Pkw?y?|Pk?|Parkway|Hwy?|Highway|Ex|Expw?y?|Ter|Terrace|Sq|Square)\.?$/i.test(s)) return null;

  // Title case
  s = s
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bLlc\b/g, "LLC")
    .replace(/\bInc\b/g, "Inc.")
    .replace(/\bBbq\b/g, "BBQ")
    .replace(/\(Name Tbd\)/g, "(Name TBD)")
    .replace(/\bDba\b/g, "dba")
    // Fix apostrophe title-case: "Ralph'S" → "Ralph's"
    .replace(/'(\w)/g, (_, c) => `'${c.toLowerCase()}`)
    .replace(/^(\w)/, (c) => c.toUpperCase());

  // Source-typo and brand-casing fixes. SCC clerks type the location descriptor
  // by hand, so real South Bay street names arrive misspelled — "Chick-Fil-A,
  // Blossim Hill & Almaden #3924" published with the street name wrong while the
  // address field carried the correct "1162 Blossom Hill Rd". Title-casing above
  // can't catch these, and a misspelled proper noun is the most visible kind of
  // error on a card.
  for (const [pattern, fix] of NAME_TYPO_FIXES) s = s.replace(pattern, fix);

  return s || null;
}

/**
 * Clean and shorten an address to just the street portion.
 */
export function cleanAddress(raw) {
  if (!raw) return null;
  let s = raw.trim();

  // County plan check SR0886600 lists "WS 1ST ST." The city's property record
  // identifies the building at 374 South First Street.
  // https://gis.sanjoseca.gov/docs/historicresources/DPR/1037.pdf
  s = s.replace(/^374\s+WS\s+1ST\s+ST\.?(?=,\s*SAN JOSE\b)/i, "374 S 1ST ST");

  // Some rows append the city with no comma before it, or with no "CA" after
  // it, so a comma-only rule doesn't fire and the city ships inside the street
  // address: "99 E MIDDLEFIELD RD. MOUNTAIN VIEW CA 94043" and "82-96 E SANTA
  // CLARA ST., K101 SAN JOSE" both reached the food radar that way. Anchored to
  // the end of the string so a street named for a city ("1 San Jose Ave") is
  // untouched. SR0886391 shortens CA to C. Only accept C before a ZIP code
  // following a known city so a lettered unit stays part of the address.
  s = s.replace(
    /[\s,]+(SAN\s+JOSE|SANTA\s+CLARA|SUNNYVALE|MOUNTAIN\s+VIEW|PALO\s+ALTO|LOS\s+ALTOS(?:\s+HILLS)?|LOS\s+GATOS|CUPERTINO|CAMPBELL|SARATOGA|MILPITAS|MORGAN\s+HILL|GILROY)(?:\s*,?\s*(?:CA\b|C(?=\s+\d{5}\b)))?(?:\s*\d{5}(?:-\d{4})?)?\s*$/i,
    "",
  ).trim();

  // Fallback for other comma-delimited cities. Strip known cities first so
  // "UNIT C SAN JOSE CA" retains the unit. CA must be the final state token,
  // not the start of CAMPBELL (which previously swallowed ", UNIT C").
  const commaIdx = s.search(/,\s*[A-Z ]+,?\s*CA\b(?:\s+\d{5}(?:-\d{4})?)?\s*$/i);
  if (commaIdx > 0) s = s.slice(0, commaIdx);

  s = s.trim().replace(/\s+/g, " ");

  // SCC entry sometimes splits BLVD as "B L" (typo) — normalize before title-casing
  s = s.replace(/\bB\s+L\b\.?/gi, "Blvd");

  // County records misspell San José's Barack Obama Boulevard as "BARAK OBAMA
  // BLVD" (seen 2026-08-06 on Bay Padel San Jose at #87). It's a person's name
  // on a street sign — ship the correct spelling.
  s = s.replace(/\bBarak\b(?=\s+Obama\b)/gi, "Barack");

  // Title case. Each abbreviation rule consumes an optional trailing period
  // so a raw input that already has one (e.g. "DR.") doesn't double up to "Dr..".
  s = s
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bBl\b\.?/g, "Blvd")
    .replace(/\bAv\b\.?/g, "Ave")
    .replace(/\bSt\b\.?/g, "St.")
    .replace(/\bRd\b\.?/g, "Rd.")
    .replace(/\bDr\b\.?/g, "Dr.")
    .replace(/\bCt\b\.?/g, "Ct.")
    .replace(/\bCi\b\.?/g, "Cir.")
    .replace(/\bEx\b\.?/g, "Expwy")
    .replace(/\bPy\b\.?/g, "Pkwy")
    .replace(/\bWy\b\.?/g, "Way")
    .replace(/\bSte\b\.?/g, "Ste.")
    // Food-court space numbers identify real locations, not permit noise.
    .replace(/\bFc-(\d+)\b/gi, "FC-$1")
    .replace(/\bUnit\s+Tbd\b/gi, "")
    .replace(/\bUnit\s+Nc-[\w,\s]+$/i, "")
    // Spanish prepositions in proper-noun South Bay place names stay lowercase
    // after title-casing ("El Paseo de Saratoga"). Skip "De Anza" — that's a
    // surname (Juan Bautista de Anza) rendered "De Anza" in local naming.
    .replace(/\bEl Paseo De\b/g, "El Paseo de")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.,]+$/, "");

  s = normalizeSouthBayAddress(s);

  return s || null;
}

// Apply a correction only to the specific county record and address it covers.
const PERMIT_LOCATION_OVERRIDES = {
  // The store directory and Cupertino both give Stevens Creek Boulevard.
  // https://content.govdelivery.com/accounts/CACUPERTINO/bulletins/3fb2daa
  SR0883101: {
    countyAddress: /^19765 Stevens Creeks$/,
    address: "19765 Stevens Creek Blvd",
  },
  // Cupertino's business update lists Vallco Parkway, Suite 100.
  // https://content.govdelivery.com/accounts/CACUPERTINO/bulletins/432a39c
  SR0881910: {
    countyAddress: /^19900 Valco Pkwy, Ste\. B100$/,
    address: "19900 Vallco Pkwy, Ste. 100",
  },
  // Campbell's permit record identifies the site in San Tomas Plaza.
  // https://www.campbellca.gov/AgendaCenter/ViewFile/Minutes/173
  SR0886880: {
    countyAddress: /^90 (?:N )?San Tomas Aquino Rd$/,
    address: "90 N San Tomas Aquino Rd",
    cityName: "CAMPBELL",
  },
  // Sunnyvale permit BLDG-2024-4696 identifies Yafa Hummus on El Camino Real.
  // https://www.sunnyvale.ca.gov/home/showpublisheddocument/3396/639110619128870000
  SR0878962: {
    countyAddress: /^132 Sunnyvale Saratoga Rd$/,
    address: "132 E El Camino Real",
  },
  // Chef Zhao Kitchen lists West Bayshore Road.
  // https://chefzhaokitchen.com/
  SR0882351: {
    countyAddress: /^2180 W Bayshore Dr\., #120$/,
    address: "2180 W Bayshore Rd., #120",
  },
  // The restaurant publishes the public entrance as 145 1st Street.
  // https://www.lunamexicankitchen.com/location/los-altos/
  SR0877709: {
    countyAddress: /^145 & 151 1st Street$/,
    address: VERIFIED_OPENING_EVIDENCE.SR0877709.venue.address,
  },
  // The bakery and its ribbon-cutting listing place it in Rivermark Plaza.
  // https://members.svcentralchamber.com/events/details/ribbon-cutting-nothing-bundt-cakes-rivermark-plaza-12549
  SR0884418: {
    countyAddress: /^3933 Rivermark Pkwy$/,
    address: "3933 Rivermark Plaza",
  },
};

export function permitLocation({ record_id: sourceId, site_location: siteLocation, city }) {
  const countyAddress = cleanAddress(siteLocation);
  const override = PERMIT_LOCATION_OVERRIDES[sourceId];
  const verified = override?.countyAddress?.test(countyAddress ?? "") ? override : null;
  const cityName = verified?.cityName ?? (city ?? "").toUpperCase();
  return { address: verified?.address ?? countyAddress, cityId: CITY_ID_MAP[cityName] ?? null, cityName };
}

/**
 * Build a dedup key for an item's location. The same physical suite is often
 * written different ways across permits ("...Blvd, Ste. 1891" vs "...Blvd #1891"),
 * which used to slip past dedup and surface the same venue twice (e.g. a venue's
 * main kitchen + its sushi-bar facility filed as separate food-facility permits).
 * Canonicalize unit/suite markers so identical suites collapse, while genuinely
 * different units in the same building (Unit A vs Unit B) stay distinct.
 */
function addressKey(item) {
  const addr = (item.address ?? "")
    .toLowerCase()
    .replace(/,/g, " ")
    .replace(/\b(ste|suite|unit|apt|no|#)\.?\s*/g, "#")
    .replace(/\s+/g, " ")
    .trim();
  return `${item.cityId}:${addr}`;
}

/**
 * Longest shared leading-word run across a group of names. Permit splits append
 * facility descriptors to a common base ("Asia Live Main", "Asia Live 1st Floor
 * Kitchen Sushi Bar" → "Asia Live"), so the shared prefix is the real venue name.
 * Returns "" when names diverge from the first word (keep the original name then).
 */
function commonNamePrefix(names) {
  const wordLists = names.map((n) => n.split(/\s+/));
  const first = wordLists[0];
  let i = 0;
  for (; i < first.length; i++) {
    const w = first[i].toLowerCase();
    if (!wordLists.every((wl) => (wl[i] ?? "").toLowerCase() === w)) break;
  }
  return first.slice(0, i).join(" ").trim();
}

/**
 * Collapse items sharing a normalized address into one entry. When the collapsed
 * group's names share a base prefix shorter than the kept name, use the prefix so
 * we show "Asia Live" rather than "Asia Live 1st Floor Kitchen Sushi Bar".
 */
export function dedupeByAddress(items) {
  const groups = new Map();
  for (const item of items) {
    const key = addressKey(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return [...groups.values()].map((group) => {
    const rep = group[0];
    if (group.length === 1) return rep;
    const prefix = commonNamePrefix(group.map((g) => g.name));
    if (prefix && prefix.length < rep.name.length) {
      // The county can return same-day plans in either order. Keep the
      // permit for the named business over its bar or kitchen permit.
      if (rep.status === "coming-soon" && rep.date) {
        const business = group.find(item => item.status === rep.status && item.date === rep.date
          && item.name.toLowerCase() === prefix.toLowerCase());
        if (business) return business;
      }
      return { ...rep, name: prefix };
    }
    return rep;
  });
}

// Pure legal entity names (no real business descriptor) — e.g. "Sp Social LLC", "Umesjoakland Inc."
const BARE_ENTITY_PATTERN = /^[A-Za-z0-9&'\s]{1,30}\s+(LLC|Inc\.|Inc|Corp\.|Corp|Ltd\.|Ltd|L\.L\.C\.|L\.L\.P\.|LLP|Co\.)$/i;

// Non-food establishments that sometimes appear in health permit data (law firms, spas, etc.)
// Care facilities pull a food permit for their in-house kitchen, so they land in
// the same county feed as restaurants — "Horizon Recuperative Care Facility"
// (1275 N 4th St, San Jose, SR0881482) shipped as a coming-soon "restaurant" on
// 2026-08-24. A residential medical facility is not a place to go eat.
const NON_FOOD_PATTERNS =
  /\b(LLP|L\.L\.P\.)\b|\bATTORNEY|BARRISTERS|SOLICITORS|\bLAW\s+(OFFICES?|GROUP|FIRM)\b|\bRECUPERATIVE\s+CARE\b|\bCARE\s+(FACILITY|CENTER|HOME)\b|\bSKILLED\s+NURSING\b|\bNURSING\s+(HOME|FACILITY)\b|\bASSISTED\s+LIVING\b|\bSENIOR\s+LIVING\b|\bMEMORY\s+CARE\b|\bHOSPICE\b|\bREHABILITATION\s+(CENTER|FACILITY|HOSPITAL)\b|\bCONVALESCENT\b|\bDIALYSIS\b|\bURGENT\s+CARE\b/i;

// Dollar/variety stores carry packaged food (so they get a health permit) but are
// not food destinations readers care about in a restaurant-openings feed. Grocery
// stores (Whole Foods, T&T, Grocery Outlet) are intentionally kept — only skip
// general-merchandise dollar/variety chains.
const VARIETY_STORE_PATTERNS = /\bDOLLAR\s*TREE\b|\bDOLLAR\s*GENERAL\b|\bFAMILY\s*DOLLAR\b|\b99\s*(CENTS?|¢)\b|\bDOLLARAMA\b|\bFIVE\s*BELOW\b/i;

export function shouldSkip(item) {
  const name = item.business_name ?? "";
  const rawName = name.replace(/^E-\s*/i, "").trim();

  if (item.record_id && SOURCE_ID_SKIP.has(item.record_id)) return true;
  if (isAddressDerivedBusinessName(rawName, item.site_location)) return true;
  if (SKIP_PATTERNS.test(name)) return true;
  if (EQUIPMENT_ONLY_PATTERNS.test(name)) return true;
  // SR0868682 is "555 W JAVA - BOH/DISHROOM", a back-of-house support
  // room. cleanName removes part of that context and leaves an address-like
  // fragment, so exclude the raw filing before it can become a business card.
  if (/\bBOH\s*\/\s*DISH\s*ROOM\b/i.test(rawName)) return true;
  // The companion SR0868681 filing is "555 W JAVA - FOH/SERVERY".
  // A numbered building's front-of-house food-service area is not a named
  // restaurant. Inspect raw context before cleanName removes FOH/SERVERY.
  if (/^\d+[a-z]?\b.*\s+-\s+FOH\s*\/\s*SERVERY$/i.test(rawName)) return true;
  // County filings SR0868679 and SR0884942 name food-service stations,
  // not public restaurants. Keep the raw context: cleanName/dedup shorten
  // them to "555 W Java -" and "Project Meridian". Do not exclude real
  // restaurant brands merely because they contain Coffee Station or Grill.
  // Evidence: docs/qa/2026-11-05-0507z-fact-check.md.
  if (/^\d+[a-z]?\b.*\s+-\s+COFFEE\s+STATION$/i.test(rawName)
      || /^PROJECT\b.+\bPIZZA\s+GRILL\s+WAREWASH$/i.test(rawName)) return true;
  // SCC abbreviates compartment as COMP and files milkshake stations as
  // equipment work. Preserve the raw filing context before cleanName strips it.
  if (/\b\d\s*[-\s]?COMP\.?\s+SINKS?\b|\bMILKSHAKE\s+STATION\b/i.test(rawName)) return true;
  // SR0885884: "RTI ZINGSTERS KITCHEN UPGRADE" is work on the existing
  // Palo Alto restaurant, not a coming opening. County inspection history:
  // https://stgencep.sccgov.org/sccdineout/INSPECTIONREPORT_DA600DF8G.pdf
  if (/\bKITCHEN\s+UPGRADES?\b/i.test(rawName)) return true;
  if (CORPORATE_PATTERNS.test(rawName)) return true;
  if (CITYLINE_OFFICE_PATTERN.test(rawName)) return true;
  if (NON_FOOD_PATTERNS.test(rawName)) return true;
  if (NON_RESTAURANT_FACILITY.test(rawName) && !FOOD_BUSINESS_WORD.test(rawName)) return true;
  if (VARIETY_STORE_PATTERNS.test(rawName)) return true;
  if (GAS_STATION_PATTERNS.test(rawName)) return true;
  if (FUEL_MART_PATTERNS.test(rawName)) return true;
  if (VENUE_CONCESSION_PATTERNS.test(rawName)) return true;
  // A sole proprietor files under their own legal name ("Konstantinos
  // Pantazis, A Sole Proprietorship", SR0886761): the card would print a
  // private person's name as the restaurant, and the real one is unknown.
  if (/\bSOLE\s+PROPRIETOR(?:SHIP)?\b/i.test(rawName)) return true;
  if (VENUE_ADDRESS_PATTERNS.test(item.site_location ?? "")) return true;

  // "MFF" (Mobile Food Facility) sometimes lands in the site_location field
  // instead of the name, so the MFF clause in SKIP_PATTERNS — which only sees
  // the name — misses it and the truck ships with "Mff" printed as its street
  // address. Match the address side too.
  if (/^\s*MFF\b|\bMFF\s*$/i.test(item.site_location ?? "")) return true;

  // Ghost/commissary kitchens rent numbered stalls inside a shared facility
  // ("949 Ruff Dr., Kitchen 19"). They're delivery-only production space, not a
  // storefront a reader can walk into.
  if (/\bKITCHEN\s+\d+\b/i.test(item.site_location ?? "")) return true;

  // Same facility, different unit notation. 949 Ruff Dr (San Jose) is a shared
  // ghost-kitchen building whose stalls file as "Kitchen 19", "#8.1", "K12" —
  // the "KITCHEN <n>" rule above only catches the spelled-out form, so
  // "K8.1 Spiceroot" at "949 Ruff Dr. #8.1" shipped as a coming-soon
  // restaurant on 2026-08-25. Match the building the way CITYLINE_OFFICE_PATTERN
  // matches its campus: SCC rotates record IDs, but the address is stable.
  if (/\b949\s+RUFF\s+DR\b/i.test(item.site_location ?? "")) return true;

  // NB: a leading "K<n>" stall code is NOT a skip signal on its own — food-hall
  // tenants at 1026 W Evelyn Ave file as "K107 Baybaja Kitchen" and are real
  // walk-in counters, which is why cleanName() strips the code for display
  // rather than dropping the row. The ghost-kitchen tell is the address above.

  // Grocery/retail sub-area permits: a supermarket's self-checkout lanes hold a
  // food permit of their own ("Nob Hill #604 Self Service Checkstands"), but
  // they're a fixture inside an existing store, not a food business opening.
  // Sibling of the BARISTA AREA / COFFEE AREA / BEVERAGE UNIT entries in
  // SKIP_PATTERNS. Guarded by FOOD_BUSINESS_WORD the same way
  // NON_RESTAURANT_FACILITY is, so a real venue that happens to be named
  // "Checkstand Cafe" survives.
  if (
    /\bCHECK\s*STANDS?\b|\bSELF[-\s]SERVICE\s+CHECK/i.test(rawName)
    && !FOOD_BUSINESS_WORD.test(rawName)
  ) return true;

  // Skip entries whose site location is a PO Box — a storefront food venue is
  // never located at a PO Box. These are almost always HOA/apartment amenity
  // permits (pool kitchens, clubhouses) filed under a mailing address.
  if (/\bP\.?\s*O\.?\s*BOX\b/i.test(item.site_location ?? "")) return true;

  // Skip entries with no city or city outside South Bay
  const city = (item.city ?? "").toUpperCase();
  if (!SOUTH_BAY_CITIES.has(city)) return true;

  // Skip if cleaned name is null (generic TI placeholder)
  const cleaned = cleanName(name);
  if (!cleaned) return true;

  // Skip pure legal entity names with no real business descriptor
  // e.g. "Sp Social LLC", "Umesjoakland Inc." — no actual restaurant name
  if (BARE_ENTITY_PATTERN.test(cleaned)) {
    const wordsBeforeEntity = cleaned.replace(/\s+(LLC|Inc\.|Inc|Corp\.|Corp|Ltd\.|Ltd|L\.L\.C\.|Co\.)$/i, "").trim().split(/\s+/);
    if (wordsBeforeEntity.length <= 2) return true;
  }

  return false;
}

// These records are Santa Clara County health-permit filings, so "name" is
// whatever went on the application — often the applicant rather than a business
// ("Anne Doan"), an operator ("Latin & Asian Hospitality Group"), or an opaque
// code ("Rti - Wei's Fish"). The model has no menu, so it was reading cuisine off
// the name and stating it as fact: "Anne Doan" became "Vietnamese restaurant"
// — a cuisine guessed from a person's surname. Name + address + city is all we
// actually know; when the name isn't a chain we recognize, say only that.
const CUISINE_INFERENCE_RULE = `Use only the supplied business name, address and CITY as factual evidence. The name may be a person, a holding company, a code, or an opaque brand; never guess its business type, cuisine or nationality from that. State a business type or cuisine only when the name explicitly says it ("Golden Pin Donuts" → donut shop, "Xom Cafe -Coffee Bar" → coffee bar). Do not add unstated modifiers: "yogurt" does not establish frozen yogurt, and "Flora" does not establish a flower shop. Do not use remembered chain details, menus, history, dates or operating status that are absent from the input. Otherwise use a location-only line, such as "Food business on Lafayette St in Santa Clara." Never offer alternative guesses with "or", "perhaps", "possibly" or similar hedges. Use null if no useful factual sentence is supported.`;

/**
 * Generate one-line blurbs for a list of recently opened restaurants using Claude Sonnet.
 * Returns a map of item id → blurb string.
 */
function blurbList(items, { includeAddress = true } = {}) {
  return items.map((i) => {
    const location = includeAddress ? ` at ${i.address ?? "unknown address"}` : "";
    return `- ID: ${i.id} | ${i.name}${location} — CITY: ${i.cityName}`;
  }).join("\n");
}

// Title-case a SCC-record city name ("SAN JOSE" -> "San Jose") for the
// mismatch check below and for override authoring.
function titleCaseCity(cityName) {
  return String(cityName || "")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// D55: shopping-center names that borrow another city's name ("El Paseo de
// Saratoga" is in San Jose; the plaza's own name reads as a stronger signal
// to the model than the trailing city field) fool the blurb model into
// writing "opening in Saratoga" for a San Jose address. Scan the generated
// blurb for an "in <City>"/"at <City>" location claim naming a DIFFERENT
// covered city than the record's actual cityName and drop the blurb (falls
// back to null, same as a failed generation) rather than ship a wrong city.
function blurbCityMismatch(blurb, cityName) {
  if (!blurb || !cityName) return null;
  const correct = titleCaseCity(cityName).toLowerCase();
  for (const rawCity of new Set(Object.keys(CITY_ID_MAP))) {
    const candidate = titleCaseCity(rawCity);
    if (candidate.toLowerCase() === correct) continue;
    const re = new RegExp(`\\b(?:in|at)\\s+${candidate}\\b`, "i");
    if (re.test(blurb)) return candidate;
  }
  return null;
}

// Manual overrides are hand-verified — trust them outright. AI-generated
// blurbs get a post-gen city-mismatch check (D55): a plaza named after a
// different city (El Paseo de Saratoga, in San Jose) can fool the model
// into writing "opening in Saratoga" for a San Jose address. Drop rather
// than ship a wrong city — falls back to null, same as a failed generation.
export function resolveBlurb(item, aiBlurbMap) {
  if (item.sourceId === "SR0884182" && item.status === "opened") {
    return "The Cityline shop began regular hours December 16 after a soft opening.";
  }
  // L&L confirms the move to Camden Avenue but gives no reopening date.
  // https://www.hawaiianbarbecue.com/locations/campbell
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0883898
  if (item.sourceId === "SR0883898" && (item.status === "coming-soon" || item.status === "inspection-complete")) {
    return "L&L is moving its Campbell location from West Campbell Avenue to Camden Avenue.";
  }
  // These Valley Fair plans repeatedly lost their descriptions to unsupported
  // wording. Use the business type and city on the filing until inspection.
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0885916
  // https://data.sccgov.org/resource/skd7-7ix3.json?record_id=SR0886391
  if (item.status === "coming-soon" && (item.sourceId === "SR0885916" || item.sourceId === "SR0886391")) {
    return shortPlan(item);
  }
  const inspection = item.status === "inspection-complete";
  const override = !inspection && item.sourceId && BLURB_OVERRIDES[item.sourceId];
  if (override) return override;
  const aiBlurb = aiBlurbMap[item.id] ?? null;
  if (aiBlurb && !hasSourceBackedFoodType(aiBlurb, item.name)) {
    console.warn(`[blurb-source-type] Dropped unsupported business-type detail for ${item.id}`);
    return null;
  }
  const mismatch = blurbCityMismatch(aiBlurb, item.cityName);
  if (mismatch) {
    console.warn(`[blurb-city-mismatch] "${item.name}" (${item.cityName}) blurb names "${mismatch}": ${JSON.stringify(aiBlurb)}`);
    return null;
  }
  if (inspection && aiBlurb && !isNeutralInspectionBlurb(aiBlurb)) {
    console.warn(`[inspection-blurb-claim] Dropped opening/operating claim for ${item.id}`);
    return null;
  }
  return aiBlurb;
}

/**
 * Shared bounded Sonnet call. IDs bind structured responses to exact records,
 * including different branches with the same business name.
 */
async function generateBlurbMap(items, { prompt, label, lengthFallback }) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey || items.length === 0) return {};
  const client = new Anthropic({ apiKey, maxRetries: 0, timeout: 60_000 });
  const map = await generateFoodBlurbMap({
    items, prompt, label, lengthFallback, createMessage: (request) => client.messages.create(request),
  });
  if (Object.keys(map).length < items.length) {
    console.warn(`${label} failed to cover ${items.length - Object.keys(map).length} records; optional blurbs remain null. See [food-blurbs] diagnostics.`);
  }
  return map;
}

async function generateBlurbs(items) {
  const prompt = `You are a local journalist writing one-line descriptions for a South Bay residents' news site.

For each newly opened restaurant below, write one concise factual sentence (max 12 words) describing what kind of food or experience it offers. Use a business type explicit in its name or the supplied location. No exclamation points, no hype. Don't start with the restaurant name.

The "CITY:" field after each address is the authoritative city — always trust it over the street address. Shopping centers are sometimes named after a different city than the one they're actually in (e.g. "El Paseo de Saratoga" is a plaza in San Jose, not Saratoga) — you may mention the plaza's name, but never claim the restaurant is "in" or "at" a city other than the one given in CITY:.

${CUISINE_INFERENCE_RULE}

Examples of good blurbs:
- "Cafe on El Camino Real in Mountain View."
- "Donut shop on Bascom Avenue in Campbell."
- "Food business on Lafayette Street in Santa Clara."

Restaurants:
${blurbList(items)}

Respond with a JSON object containing "blurbs": an array of objects with the exact "id" and a "blurb" string or null for every record. No markdown, no explanation.`;
  return generateBlurbMap(items, { prompt, label: "Blurb generation" });
}

function comingSoonPrompt(items, { retry }) {
  const guidance = retry
    ? "Rewrite only the records listed below. Aim for 5 to 8 words. Count each word, including each part of the city name. Omit the street and shopping center. Use only the explicit type and CITY, as in \"Cafe planned in Mountain View.\""
    : "Choose one location detail. Do not combine a shopping center, street and city.";
  return `You are a local journalist writing one-line descriptions for a South Bay residents' news site.

For each "coming soon" record below, write one concise factual sentence (max 12 words). Use only a business type explicit in the name. Do not add "restaurant" unless the name says it. No exclamation points, no hype. Don't start with the restaurant name.

${guidance}

CITY is authoritative. Never use another city, even if a shopping center name suggests one.

${CUISINE_INFERENCE_RULE}

Permit records:
${blurbList(items, { includeAddress: !retry })}

Respond with a JSON object containing "blurbs": an array of objects with the exact "id" and a "blurb" string or null for every record. No markdown, no explanation.`;
}

// Write a short line from the permit alone for reviewed plans or after two overlong answers.
// Keep unknown concepts and all other permit states out of this fallback.
function shortPlan(item) {
  if (item.status !== "coming-soon" || !Object.hasOwn(CITY_ID_MAP, item.cityName)) return null;
  const type = item.name?.match(/\b(hot pot|juice|cafe|bakery|creamery|coffee|bbq|restaurant)\b/i)?.[0].toLowerCase();
  if (!type) return null;
  const subject = { juice: "Juice bar", coffee: "Coffee shop", bbq: "BBQ" }[type]
    ?? type[0].toUpperCase() + type.slice(1);
  return `${subject} planned in ${titleCaseCity(item.cityName)}.`;
}

export const comingSoonBlurbOptions = {
  label: "Coming-soon blurb generation", prompt: comingSoonPrompt, lengthFallback: shortPlan,
};

/** Generate neutral descriptions for permits whose only dated fact is inspection. */
async function generateInspectionBlurbs(items) {
  const prompt = `You are a local journalist writing one-line descriptions for a South Bay residents' news site.

For each food business below, write one concise factual sentence (max 12 words) describing its apparent business type or location. These records only establish that a county final inspection occurred. Never say or imply the business opened, is new, recently opened, or is now operating. No exclamation points, no hype. Don't start with the business name.

The "CITY:" field after each address is authoritative. ${CUISINE_INFERENCE_RULE}

Businesses:
${blurbList(items)}

Respond with a JSON object containing "blurbs": an array of objects with the exact "id" and a "blurb" string or null for every record. No markdown, no explanation.`;
  return generateBlurbMap(items, { prompt, label: "Inspection blurb generation" });
}

// ── Google Places photoRef enrichment ────────────────────────────────────
// Tile UI on /#food shows each opening as a square card with a real photo.
// First try a branch match in places.json. Fall back to a live
// Places Text Search for new locations. Cache misses too — sub-second cost,
// but no point hammering Google on items we know have no photo.
function loadPhotoCache() {
  if (!existsSync(PHOTO_CACHE_PATH)) return { byKey: {} };
  try { return JSON.parse(readFileSync(PHOTO_CACHE_PATH, "utf8")); } catch { return { byKey: {} }; }
}

function savePhotoCache(cache) {
  cache.generatedAt = new Date().toISOString();
  writeFileAtomic(PHOTO_CACHE_PATH, JSON.stringify(cache, null, 2) + "\n");
}

async function searchPlacesPhotoRef(item, apiKey) {
  if (!apiKey) return null;
  const { name, address, cityId } = item;
  const cityLabel = (cityId || "").replace(/-/g, " ");
  const query = address ? `${name} ${address} ${cityLabel}` : `${name} ${cityLabel}`;
  try {
    const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "places.photos,places.displayName,places.formattedAddress,places.types,places.primaryType",
      },
      body: JSON.stringify({ textQuery: query, maxResultCount: 1 }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const place = data.places?.[0];
    // A wrong photo is worse than none (the tile falls back to an
    // illustration), so only trust a hit that is plainly this business.
    if (!placeMatchesFoodItem(item, place)) return null;
    return place.photos?.[0]?.name || null;
  } catch (err) {
    console.warn(`  ⚠️  Places lookup failed for ${name}: ${err.message}`);
    return null;
  }
}

async function enrichWithPhotos(items) {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  const cache = loadPhotoCache();
  let localPlaces = [];
  try {
    const { places } = JSON.parse(readFileSync(PLACES_PATH, "utf8"));
    if (Array.isArray(places)) localPlaces = places;
  } catch (error) {
    console.warn(`  Places directory unavailable: ${error.message}`);
  }
  const localPlacesById = new Map(localPlaces.map((place) => [place.id, place]));
  let venueHits = 0, cacheHits = 0, apiHits = 0;

  for (const item of items) {
    // Tier 1: a food place at the same address with the same business name.
    const venueRef = localPlaces.find((place) => place.photoRef && localPlaceMatchesFoodItem(item, place))?.photoRef;
    if (venueRef) { item.photoRef = venueRef; venueHits++; continue; }

    // Tier 2: scc-food-photo-cache.json keyed by sourceId.
    const key = foodPhotoCacheKey(item);
    if (Object.prototype.hasOwnProperty.call(cache.byKey, key)) {
      const cached = cache.byKey[key];
      const cachedPlace = localPlacesById.get(cached?.split("/")[1]);
      if (cachedPlace && !localPlaceMatchesFoodItem(item, cachedPlace)) {
        cache.byKey[key] = null;
      } else if (cached) { item.photoRef = cached; cacheHits++; }
      continue;
    }

    // Tier 3: live Google Places Text Search (paid, cached).
    const ref = await searchPlacesPhotoRef(item, apiKey);
    cache.byKey[key] = ref;
    if (ref) { item.photoRef = ref; apiHits++; }
    await new Promise((r) => setTimeout(r, 250));
  }

  const conflicts = discardConflictingFoodPhotos(items, cache.byKey);
  for (const conflict of conflicts) {
    console.warn(`  Suppressed unverified photos for ${conflict.sourceIds.join(", ")}: place ${conflict.placeId} was assigned across ${conflict.cities.join(" / ")}.`);
  }
  savePhotoCache(cache);
  const missing = items.filter((item) => !item.photoRef).length;
  console.log(`  Photos: ${venueHits} from places.json, ${cacheHits} cached, ${apiHits} new lookups, ${missing} no photo`);
}

// ── Recraft fallback for items without a Google Places photo ─────────────
// Generates a stylized food illustration so the tile grid never falls back
// to a flat gradient. Cached by sourceId so the same item reuses its tile
// across daily regens. Pruned after 30 days of being out of the feed.
function loadImageCache() {
  if (!existsSync(IMAGE_CACHE_PATH)) return {};
  try { return JSON.parse(readFileSync(IMAGE_CACHE_PATH, "utf8")); } catch { return {}; }
}

function saveImageCache(cache) {
  writeFileAtomic(IMAGE_CACHE_PATH, JSON.stringify(cache, null, 2) + "\n");
}

async function generateRecraftPrompts(items) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey || items.length === 0) return {};
  const client = new Anthropic({ apiKey });
  const list = items.map((i) => `- ${i.sourceId}: ${i.name} — ${i.blurb || "new spot"}`).join("\n");

  const prompt = `Generate a Recraft image prompt for each food spot below. Each prompt must:
- Be a short bold flat-color illustration prompt (12-22 words)
- Use food only when the supplied name or blurb identifies it
- Use a generic plate and utensils if only the cuisine is known or no food type is given
- Include a vivid 2-color palette hint (vary between items so the grid feels colorful)
- End with: "no text, no people, no logos, no faces"

Examples:
- "playful flat illustration of a French dip sandwich with melted cheese, bright purple and orange palette, no text, no people, no logos, no faces"
- "stack of colorful Japanese street crepes with strawberries and cream, pop-art style, vivid teal and pink palette, no text, no people, no logos, no faces"
- "abstract donut tower with sprinkles and glaze swirls, bold flat shapes, magenta and lemon yellow palette, no text, no people, no logos, no faces"

Items:
${list}

Respond with JSON: array of objects with "sourceId" and "prompt" fields only. No markdown.`;

  try {
    const msg = await client.messages.create({
      model: "claude-sonnet-5-6",
      max_tokens: 1500,
      messages: [{ role: "user", content: prompt }],
    });
    let text = msg.content.find((b) => b?.type === "text")?.text ?? "[]";
    text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
    const parsed = JSON.parse(text);
    const map = {};
    for (const e of parsed) if (e.sourceId && e.prompt) map[e.sourceId] = e.prompt;
    return map;
  } catch (err) {
    console.warn(`  ⚠️  prompt generation failed: ${err.message}`);
    return {};
  }
}

async function generateFallbackImages(items) {
  const need = items.filter((i) => !i.photoRef && i.sourceId);
  if (need.length === 0) {
    console.log("  All items have Google Places photos — no Recraft fallbacks needed.");
    return;
  }

  const cache = loadImageCache();
  const cachedHits = need.filter((i) => cache[i.sourceId]?.url);
  for (const item of cachedHits) item.image = cache[item.sourceId].url;

  const fresh = need.filter((i) => !cache[i.sourceId]?.url);
  if (fresh.length === 0) {
    console.log(`  Recraft fallbacks: ${cachedHits.length} cached, 0 new.`);
    saveImageCache(cache);
    return;
  }

  if (!process.env.RECRAFT_API_KEY) {
    console.warn(`  ⏭️  ${fresh.length} item(s) need Recraft tiles but RECRAFT_API_KEY is unset — skipping.`);
    saveImageCache(cache);
    return;
  }

  const prompts = await generateRecraftPrompts(fresh);
  const { generateAndUploadResized } = await import("./social/lib/recraft.mjs");

  console.log(`  Recraft fallbacks: ${cachedHits.length} cached, generating ${fresh.length} new…`);
  for (const item of fresh) {
    const baseCue = prompts[item.sourceId]
      || "stylized plate and utensils, bold flat-color graphic, vivid colors, no text, no people, no logos, no faces";
    const fullPrompt = `${baseCue}. Bold flat-color illustration, vibrant colors, decorative composition, square 1:1 ratio. Absolutely NO TEXT, no letters, no words, no logos, no people, no faces.`;

    let url = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        // /#food tiles display at 217x162 (FoodTile) — 450x340 lossy webp q80
        // is generous headroom vs. Recraft's lossless ~1MB+ source (D45).
        const result = await generateAndUploadResized({
          prompt: fullPrompt,
          pathname: `food-tiles/${item.sourceId}-450.webp`,
          width: 450,
          height: 340,
        });
        url = result.url;
        break;
      } catch (err) {
        const msg = err.message || "";
        if (msg.includes("429") && attempt < 2) {
          const wait = 4000 * (attempt + 1);
          console.warn(`  ⏳ ${item.name} rate-limited, waiting ${wait}ms…`);
          await new Promise((r) => setTimeout(r, wait));
          continue;
        }
        console.warn(`  ⚠️  ${item.name}: ${msg}`);
        break;
      }
    }

    if (url) {
      item.image = url;
      cache[item.sourceId] = { url, prompt: baseCue, generatedAt: new Date().toISOString() };
      console.log(`  ✓ tile ${item.name}`);
    }
    await new Promise((r) => setTimeout(r, 1500));
  }

  // Prune entries not seen in current items + older than 30 days.
  const liveIds = new Set(items.map((i) => i.sourceId).filter(Boolean));
  const now = Date.now();
  const pruned = {};
  for (const [id, entry] of Object.entries(cache)) {
    const ageDays = (now - new Date(entry.generatedAt).getTime()) / 86400000;
    if (liveIds.has(id) || ageDays < 30) pruned[id] = entry;
  }
  saveImageCache(pruned);
}

async function fetchPage(whereClause, orderField, limit = 50) {
  const params = new URLSearchParams({
    $where: whereClause,
    $order: `${orderField} DESC`,
    $limit: limit.toString(),
  });
  const url = `${API_BASE}?${params}`;
  return fetchSccFoodPage(url);
}

export function classifyCountyInspection(item) {
  if (!item.final_inspection || shouldSkip(item)) return null;
  const sourceId = item.record_id ?? null;
  return classifyFinalInspection({
    id: sourceId ?? item.business_name?.toLowerCase().replace(/\W+/g, "-"),
    name: NAME_OVERRIDES[sourceId] ?? cleanName(item.business_name),
    ...permitLocation(item),
    inspectionDate: item.final_inspection.slice(0, 10),
    sourceId,
  }, VERIFIED_OPENING_EVIDENCE[sourceId]);
}

export function collectVerifiedOpenings(finalized, lookbackDate = LOOKBACK_DATE) {
  const openings = new Map(finalized
    .filter(isVerifiedOpeningRecord)
    .map((item) => [item.sourceId, item]));
  for (const [sourceId, evidence] of Object.entries(VERIFIED_OPENING_EVIDENCE)) {
    if (!evidence.venue || openings.has(sourceId) || SOURCE_ID_SKIP.has(sourceId)) continue;
    const opening = classifyFinalInspection({ ...evidence.venue, sourceId }, evidence);
    if (isVerifiedOpeningRecord(opening)) openings.set(sourceId, opening);
  }
  return [...openings.values()]
    .filter((item) => item.date >= lookbackDate)
    .sort((a, b) => b.date.localeCompare(a.date));
}

async function main() {
  console.log("Fetching SCC restaurant permit data…\n");

  // --- Recent county final inspections ---
  const { rows: finalizedRaw, updatedAt: finalizedUpdatedAt } = await fetchPage(
    `final_inspection > '${LOOKBACK_DATE}T00:00:00.000'`,
    "final_inspection",
    100,
  );

  // SCC final_inspection also fires for re-inspections, ownership changes, and
  // long-running permit work. Classify every row as an inspection unless a
  // separate attributable source establishes a real opening date.
  const finalized = finalizedRaw.map(classifyCountyInspection).filter(Boolean);

  // Deduplicate by address (different units in same building stay distinct;
  // the same suite written two ways collapses to one — see addressKey)
  // Validate again after dedupe because its shared-prefix transform can create a
  // new display name that no individual source record had.
  const finalizedDeduped = dedupeByAddress(finalized)
    .filter((item) => !isAddressDerivedBusinessName(item.name, item.address));
  const openedDeduped = collectVerifiedOpenings(finalizedDeduped);
  const inspectionsDeduped = finalizedDeduped
    .filter((item) => item.status === "inspection-complete");

  // --- Coming soon: plan approved but no final inspection yet ---
  const { rows: comingSoonRaw, updatedAt: comingSoonUpdatedAt } = await fetchPage(
    `date_plan_approved > '${LOOKBACK_DATE}T00:00:00.000' AND final_inspection IS NULL`,
    "date_plan_approved",
    100,
  );

  const comingSoon = comingSoonRaw
    .filter((item) => !shouldSkip(item))
    .map((item) => {
      const cleaned = cleanName(item.business_name);
      if (!cleaned) return null;
      const name = (item.record_id && NAME_OVERRIDES[item.record_id]) ?? cleaned;
      return {
        id: `soon-${item.record_id ?? item.business_name?.toLowerCase().replace(/\W+/g, "-")}`,
        name,
        ...permitLocation(item),
        date: item.date_plan_approved?.slice(0, 10) ?? null,
        status: "coming-soon",
        sourceId: item.record_id ?? null,
      };
    })
    .filter(Boolean);

  // Deduplicate coming soon by address
  const comingSoonDeduped = dedupeByAddress(comingSoon)
    .filter((item) => !isAddressDerivedBusinessName(item.name, item.address));

  // A final inspection closes the coming-soon permit state even when we cannot
  // honestly claim the business opened.
  const finalizedAddresses = new Set(finalizedDeduped.map((i) => addressKey(i)));
  const openedSourceIds = new Set(openedDeduped.map((item) => item.sourceId));
  const comingSoonFinal = comingSoonDeduped.filter((item) =>
    !finalizedAddresses.has(addressKey(item)) && !openedSourceIds.has(item.sourceId));

  // Generate blurbs for top opened restaurants
  const topOpened = openedDeduped.slice(0, 12);
  console.log("Generating blurbs for opened restaurants…");
  const blurbs = await generateBlurbs(topOpened);

  const openedWithBlurbs = openedDeduped.slice(0, 12).map((i) => ({
    ...i,
    blurb: resolveBlurb(i, blurbs),
  }));

  const topInspections = inspectionsDeduped.slice(0, 12);
  console.log("Generating neutral blurbs for final inspections…");
  const inspectionBlurbs = await generateInspectionBlurbs(topInspections);
  const inspectionsWithBlurbs = topInspections.map((i) => ({
    ...i,
    blurb: resolveBlurb(i, inspectionBlurbs),
  }));

  // Generate anticipation blurbs for top coming-soon restaurants
  const topComingSoon = comingSoonFinal.slice(0, 12);
  console.log("Generating blurbs for coming-soon restaurants…");
  const comingSoonBlurbs = await generateBlurbMap(topComingSoon, comingSoonBlurbOptions);

  const comingSoonWithBlurbs = topComingSoon.map((i) => ({
    ...i,
    blurb: resolveBlurb(i, comingSoonBlurbs),
  }));

  // Attach Google Places photoRef so /#food can render real-photo tiles.
  console.log("Looking up Google Places photos…");
  await enrichWithPhotos([...openedWithBlurbs, ...inspectionsWithBlurbs, ...comingSoonWithBlurbs]);

  // Generate Recraft food illustrations for items that didn't get a Places photo.
  console.log("Recraft fallback for items without Places photo…");
  await generateFallbackImages([...openedWithBlurbs, ...inspectionsWithBlurbs, ...comingSoonWithBlurbs]);

  const sourceHealth = assessFoodSourceFreshness({
    updatedAt: finalizedUpdatedAt ?? comingSoonUpdatedAt,
    rawInspections: finalizedRaw, inspections: inspectionsDeduped,
  });
  const output = {
    generatedAt: new Date().toISOString(),
    lookbackDays: LOOKBACK_DAYS,
    sourceUrl: "https://data.sccgov.org/resource/skd7-7ix3",
    sourceHealth,
    opened: openedWithBlurbs,
    inspections: inspectionsWithBlurbs,
    comingSoon: comingSoonWithBlurbs,
  };

  writeFileAtomic(OUT_PATH, JSON.stringify(output, null, 2) + "\n");

  console.log(`✅ ${openedDeduped.length} verified openings, ${inspectionsDeduped.length} final inspections, ${comingSoonFinal.length} coming soon → scc-food-openings.json`);
  console.log("\nRecently opened:");
  openedDeduped.slice(0, 8).forEach((i) => console.log(`  [${i.date}] ${i.name} — ${i.address}, ${i.cityName}`));
  console.log("\nRecent final inspections (not opening claims):");
  inspectionsDeduped.slice(0, 8).forEach((i) => console.log(`  [${i.inspectionDate}] ${i.name} — ${i.address}, ${i.cityName}`));
  console.log("\nComing soon:");
  comingSoonFinal.slice(0, 8).forEach((i) => console.log(`  [${i.date}] ${i.name} — ${i.address}, ${i.cityName}`));

  // Source modification time, request success, and eligible restaurant activity
  // are separate observations. Schools/MFF/vending can be newer than every
  // eligible inspection without indicating a request or filtering failure.
  console.log(`[food-source] ${JSON.stringify(sourceHealth)}`);
  if (sourceHealth.status === "stale") {
    await catSignal({
      key: "scc-food-source-stale",
      title: "SBT food permits — county dataset has not updated",
      body: `County requests succeeded, but SCC last updated the dataset ${sourceHealth.ageDays} days ago (${sourceHealth.updatedAt}). `
        + `Newest raw final inspection: ${sourceHealth.newestRawInspection ?? "none"}; newest eligible inspection: ${sourceHealth.newestEligibleInspection ?? "none"}. `
        + "This measures the county dataset, not restaurant openings or a filtering failure.",
    });
  } else if (sourceHealth.status === "unknown") {
    await catSignal({
      key: "scc-food-source-age-unknown",
      title: "SBT food permits — county update time unavailable",
      body: "County record requests succeeded but provided no valid source modification timestamp. Source age is unknown; the eligible restaurant list may be quiet. Check the response headers.",
    });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(async (err) => {
    console.error("ERROR:", err.message);
    if (err.code === "SCC_SOURCE_REQUEST_FAILED") {
      await catSignal({ key: "scc-food-source-request", title: "SBT food permits — county request failed", body: err.message });
    }
    process.exit(1);
  });
}
