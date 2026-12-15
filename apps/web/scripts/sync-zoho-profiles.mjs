#!/usr/bin/env node
/**
 * Generates coaCh profiles from Zoho Creator.
 *
 * Reads three reports from the `hackathons` app (workspace `mlhacks`) and writes
 * the raw rows to `public/zoho-profiles.json`, which the web app maps into
 * profiles at load time. The file is gitignored on purpose: it holds real staff
 * data and belongs on a machine, not in the repo.
 *
 * Credentials (a Zoho OAuth self-client or a short-lived access token):
 *
 *   ZOHO_ACCESS_TOKEN=...                                   # simplest
 *   # or
 *   ZOHO_CLIENT_ID=... ZOHO_CLIENT_SECRET=... ZOHO_REFRESH_TOKEN=...
 *
 * Optional: ZOHO_ACCOUNTS_URL (default https://accounts.zoho.com),
 *           ZOHO_CREATOR_URL (default https://creator.zoho.com),
 *           ZOHO_ACCOUNT_OWNER (default mlhacks), ZOHO_APP (default hackathons).
 *
 * Required scopes: ZohoCreator.report.READ.
 *
 *   npm run sync:zoho -w @coach-quest/web
 */
import { writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ACCOUNTS_URL = process.env.ZOHO_ACCOUNTS_URL ?? "https://accounts.zoho.com";
const CREATOR_URL = process.env.ZOHO_CREATOR_URL ?? "https://creator.zoho.com";
const ACCOUNT_OWNER = process.env.ZOHO_ACCOUNT_OWNER ?? "mlhacks";
const APP = process.env.ZOHO_APP ?? "hackathons";

const REPORTS = {
  staff: "Staff_Report",
  assignments: "All_Member_Event_Assignments",
  availability: "All_Availabilities",
};

/** Only coaChes; the same Staff form also holds Event Staff, Streamers and other MLHers. */
const STAFF_CRITERIA = 'Type == "Coach"';

const outFile = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "zoho-profiles.json");

async function accessToken() {
  if (process.env.ZOHO_ACCESS_TOKEN) return process.env.ZOHO_ACCESS_TOKEN;

  const { ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN } = process.env;
  if (!ZOHO_CLIENT_ID || !ZOHO_CLIENT_SECRET || !ZOHO_REFRESH_TOKEN) {
    throw new Error(
      "Set ZOHO_ACCESS_TOKEN, or ZOHO_CLIENT_ID + ZOHO_CLIENT_SECRET + ZOHO_REFRESH_TOKEN.",
    );
  }

  const response = await fetch(`${ACCOUNTS_URL}/oauth/v2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: ZOHO_CLIENT_ID,
      client_secret: ZOHO_CLIENT_SECRET,
      refresh_token: ZOHO_REFRESH_TOKEN,
    }),
  });
  const payload = await response.json();
  if (!payload.access_token) throw new Error(`Zoho token refresh failed: ${JSON.stringify(payload)}`);
  return payload.access_token;
}

async function fetchReport(token, report, criteria) {
  const rows = [];
  let cursor = null;
  for (let page = 0; page < 200; page += 1) {
    const url = new URL(`${CREATOR_URL}/api/v2/${ACCOUNT_OWNER}/${APP}/report/${report}`);
    if (criteria) url.searchParams.set("criteria", criteria);
    if (cursor) url.searchParams.set("record_cursor", cursor);

    const response = await fetch(url, {
      headers: { Authorization: `Zoho-oauthtoken ${token}` },
    });
    if (!response.ok) {
      throw new Error(`${report}: HTTP ${response.status} ${await response.text()}`);
    }
    const payload = await response.json();
    const body = payload.data && !Array.isArray(payload.data) ? payload.data : payload;
    if (body.code !== 3000) throw new Error(`${report}: Zoho error ${body.code} ${body.message ?? ""}`);

    const pageRows = Array.isArray(body.data) ? body.data : [];
    rows.push(...pageRows);
    cursor = body.record_cursor ?? null;
    if (!cursor || pageRows.length === 0) break;
  }
  return rows;
}

async function main() {
  const token = await accessToken();
  const [staff, assignments, availability] = await Promise.all([
    fetchReport(token, REPORTS.staff, STAFF_CRITERIA),
    fetchReport(token, REPORTS.assignments, STAFF_CRITERIA),
    fetchReport(token, REPORTS.availability, null),
  ]);

  const coachIds = new Set(staff.map((row) => row.ID));
  const snapshot = {
    generatedAt: new Date().toISOString(),
    reports: REPORTS,
    // Creator returns only the columns in the report view. Recording them lets
    // the app show a checkbox it cannot see as unknown rather than unticked.
    staffFields: [...new Set(staff.flatMap((row) => Object.keys(row)))].sort(),
    staff,
    assignments: assignments.filter((row) => coachIds.has(row.Staff?.ID)),
    availability: availability.filter((row) => coachIds.has(row.Staff?.ID)),
  };

  await mkdir(dirname(outFile), { recursive: true });
  await writeFile(outFile, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");

  console.log(
    `Wrote ${outFile}\n  ${staff.length} coaChes, ${snapshot.assignments.length} assignments, ${snapshot.availability.length} availability windows, ${snapshot.staffFields.length} staff fields exposed by ${REPORTS.staff}`,
  );
  console.log(
    "  If onboarding items render as unknown, widen the Staff report view in Zoho: Creator returns only its columns.",
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
