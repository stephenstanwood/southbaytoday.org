import { addIsoDays } from "./dates.mjs";

// The city's previously published CC0 download. The catalog now sends it to
// /api/, which robots.txt excludes along with /datastore/. See
// docs/food-permit-refresh.md before changing this URL or following redirects.
export const SAN_JOSE_PERMITS_CSV_URL = "https://data.sanjoseca.gov/dataset/2723cdec-a639-4b63-bded-175338c45473/resource/045b3678-e923-4002-b696-300955bc6d06/download/buildingpermits30.csv";

export const SAN_JOSE_PERMITS_CATALOG_URL = "https://data.sanjoseca.gov/dataset/last-30-days-building-permits";
export const SAN_JOSE_NAMED_PERMITS_MAP_URL = "https://geo.sanjoseca.gov/server/rest/services/PLN/PLN_Geocortex_Public_PRD/MapServer/340";

export const SAN_JOSE_PERMITS_MAP_URL = "https://geo.sanjoseca.gov/server/rest/services/PLN/PLN_PermitsAndComplaints/MapServer/7";

const REQUIRED_COLUMNS = [
  "gx_location", "FOLDERNUMBER", "FOLDERDESC", "FOLDERNAME",
  "WORKDESCRIPTION", "SUBTYPEDESCRIPTION", "ISSUEDATE",
  "DWELLINGUNITS", "PERMITVALUATION",
];

/** Preserve quoted commas, escaped quotes and multiline permit descriptions. */
export function parseSanJosePermitCsv(input) {
  const text = String(input).replace(/^\uFEFF/, "");
  const rows = [];
  let row = [], field = "", quoted = false, closedQuote = false;
  const endField = () => { row.push(field); field = ""; closedQuote = false; };
  const endRow = () => {
    endField();
    if (row.some((value) => value !== "")) rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') { quoted = false; closedQuote = true; }
      else field += c;
    } else if (c === '"') {
      if (field || closedQuote) throw new Error("Malformed San José permit CSV quote");
      quoted = true;
    } else if (c === ",") endField();
    else if (c === "\r" || c === "\n") {
      endRow();
      if (c === "\r" && text[i + 1] === "\n") i++;
    } else {
      if (closedQuote) throw new Error("Unexpected text after San José permit CSV quote");
      field += c;
    }
  }
  if (quoted) throw new Error("Unclosed San José permit CSV quote");
  if (field || row.length || closedQuote) endRow();
  const [headers, ...records] = rows;
  if (!headers || new Set(headers).size !== headers.length
      || REQUIRED_COLUMNS.some((key) => !headers.includes(key))) {
    throw new Error("San José permit CSV is missing required columns");
  }
  if (!records.length) throw new Error("San José permit CSV contains no records");
  return records.map((values) => {
    if (values.length !== headers.length) throw new Error("San José permit CSV row has the wrong column count");
    return Object.fromEntries(headers.map((key, i) => [key, values[i]]));
  });
}

export async function fetchSanJosePermitRecords({
  fetchImpl = fetch,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  // The shared repo lock serializes scheduled consumers in separate processes.
  // Waiting before each download also honors the host's 10-second crawl delay
  // when the two permit generators run consecutively in one refresh.
  await sleep(10_000);
  const response = await fetchImpl(SAN_JOSE_PERMITS_CSV_URL, {
    redirect: "manual",
    signal: AbortSignal.timeout(25_000),
  });
  if (response.status >= 300 && response.status < 400 && response.headers.has("location")) {
    const target = URL.parse(response.headers.get("location"), SAN_JOSE_PERMITS_CSV_URL);
    const isCatalogMigration = target?.origin === new URL(SAN_JOSE_PERMITS_CSV_URL).origin
      && target.pathname.startsWith("/api/public/catalog/resources/")
      && target.pathname.endsWith("/download")
      && target.searchParams.get("format") === "csv";
    const error = new Error(`San José permit download HTTP ${response.status} redirected. Verify the city's public CSV link.`);
    if (isCatalogMigration) error.code = "SAN_JOSE_PERMITS_CATALOG_REDIRECT";
    throw error;
  }
  if (response.status !== 200) throw new Error(`San José permit download HTTP ${response.status}`);
  return parseSanJosePermitCsv(await response.text());
}

// The City's permit map reports the same issue dates as the CSV. Its ISSUEDATE
// is the local calendar date encoded at midnight UTC (ISSUEDATEUTC is an instant).
// The Permit Pulse layer supplies work types and subtypes. The separate
// Geocortex layer also publishes the project name and folder description.
const MAP_FOLDER_TYPES = new Map([
  ["CI", "Commercial/Industrial"],
  ["MF", "Multiple Attached Dwellings"],
  ["RS", "Single Family Residential"],
]);
const MAP_FIELDS = [
  "FOLDERNUM", "ADDRESS", "ISSUEDATE", "DWELLINGUNIT", "PERMITVALUE", "WORKDESC", "SUBDESC",
];

async function queryPermitMap(layer, params, fetchImpl) {
  const query = new URL(layer + "/query");
  query.search = new URLSearchParams({ ...params, f: "json" });
  const response = await fetchImpl(query.href, {
    redirect: "error",
    signal: AbortSignal.timeout(25_000),
  });
  if (response.status !== 200) throw new Error("San José permit map HTTP " + response.status);
  const data = await response.json();
  if (!data || data.error) throw new Error("San José permit map query failed");
  return data;
}

function mapPermitRecord(row, ids, start, end) {
  if (!row || !MAP_FIELDS.every(field => Object.hasOwn(row, field))
    || typeof row.FOLDERNUM !== "string" || !row.FOLDERNUM.trim() || ids.has(row.FOLDERNUM)
    || !Number.isSafeInteger(row.ISSUEDATE) || row.ISSUEDATE < start || row.ISSUEDATE >= end
    || ![row.ADDRESS, row.WORKDESC, row.SUBDESC].every(value => value === null || typeof value === "string")
    || ![row.DWELLINGUNIT, row.PERMITVALUE].every(value => value === null || Number.isSafeInteger(value))) {
    throw new Error("San José permit map returned an invalid or duplicate permit");
  }
  ids.add(row.FOLDERNUM);
  const [year, month, day] = new Date(row.ISSUEDATE).toISOString().slice(0, 10).split("-");
  return {
    FOLDERNUMBER: row.FOLDERNUM,
    gx_location: row.ADDRESS,
    ISSUEDATE: [month, day, year].join("/"),
    DWELLINGUNITS: row.DWELLINGUNIT,
    PERMITVALUATION: row.PERMITVALUE,
    WORKDESCRIPTION: row.WORKDESC,
    SUBTYPEDESCRIPTION: row.SUBDESC,
  };
}

export async function fetchSanJosePermitMapRecords({ startDate, endDate, fetchImpl = fetch }) {
  const { features, exceededTransferLimit } = await queryPermitMap(SAN_JOSE_PERMITS_MAP_URL, {
    where: "ISSUEDATE >= DATE '" + startDate + "' AND ISSUEDATE < DATE '" + endDate + "'",
    returnGeometry: "false",
    outFields: MAP_FIELDS.join(","),
  }, fetchImpl);
  if (!Array.isArray(features) || features.length === 0 || exceededTransferLimit || features.length >= 2_000) {
    throw new Error("San José permit map returned an empty or incomplete permit window");
  }

  const start = Date.parse(startDate);
  const end = Date.parse(endDate);
  const ids = new Set();
  return features.map(feature => {
    const row = feature?.attributes;
    const permit = mapPermitRecord(row, ids, start, end);
    const type = permit.FOLDERNUMBER.split("-").at(-1);
    return { ...permit, FOLDERDESC: MAP_FOLDER_TYPES.get(type) ?? "" };
  });
}

const NAMED_MAP_FIELDS = [...MAP_FIELDS, "OBJECTID", "FOLDERNAME", "FOLDERDESC"];
const MAP_PAGE_SIZE = 1_000;

export async function fetchSanJoseNamedPermitMapRecords({ today, fetchImpl = fetch }) {
  const layer = SAN_JOSE_NAMED_PERMITS_MAP_URL;
  const { objectIdFieldName, objectIds } = await queryPermitMap(layer, {
    where: "1=1",
    returnIdsOnly: "true",
  }, fetchImpl);
  if (objectIdFieldName !== "OBJECTID" || !Array.isArray(objectIds) || objectIds.length === 0
    || objectIds.some(id => !Number.isSafeInteger(id) || id < 1)
    || new Set(objectIds).size !== objectIds.length) {
    throw new Error("San José named permit map returned an invalid permit inventory");
  }

  // ArcGIS returns the full ID inventory separately from its paged feature
  // rows. Match every row to that inventory before replacing the report.
  const expectedIds = objectIds.toSorted((a, b) => a - b);
  const start = Date.parse(addIsoDays(today, -30));
  const end = Date.parse(addIsoDays(today, 1));
  const ids = new Set();
  const records = [];
  let latestIssueDate = 0;
  for (let offset = 0; offset < expectedIds.length; offset += MAP_PAGE_SIZE) {
    const pageIds = expectedIds.slice(offset, offset + MAP_PAGE_SIZE);
    const { features, exceededTransferLimit } = await queryPermitMap(layer, {
      where: "1=1",
      returnGeometry: "false",
      outFields: NAMED_MAP_FIELDS.join(","),
      orderByFields: "OBJECTID ASC",
      resultOffset: offset,
      resultRecordCount: pageIds.length,
    }, fetchImpl);
    const lastPage = offset + pageIds.length === expectedIds.length;
    if (!Array.isArray(features) || features.length !== pageIds.length || (lastPage && exceededTransferLimit)) {
      throw new Error("San José named permit map returned an incomplete permit page");
    }
    for (const [index, feature] of features.entries()) {
      const row = feature?.attributes;
      if (row?.OBJECTID !== pageIds[index]
        || typeof row.FOLDERNAME !== "string" || !row.FOLDERNAME.trim()
        || typeof row.FOLDERDESC !== "string" || !row.FOLDERDESC.trim()) {
        throw new Error("San José named permit map returned a changed or unnamed permit");
      }
      const permit = mapPermitRecord(row, ids, start, end);
      records.push({ ...permit, FOLDERNAME: row.FOLDERNAME, FOLDERDESC: row.FOLDERDESC });
      latestIssueDate = Math.max(latestIssueDate, row.ISSUEDATE);
    }
  }
  if (latestIssueDate < Date.parse(addIsoDays(today, -7))) {
    throw new Error("San José named permit map has no permits in the past week");
  }
  return records;
}
