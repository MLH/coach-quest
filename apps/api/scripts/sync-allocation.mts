#!/usr/bin/env node
/**
 * Imports the month being allocated into the board's input file.
 *
 *   npm run sync:allocation                       # next month, first-Monday run date
 *   MONTH=2027-01 npm run sync:allocation          # a specific month
 *
 * Writes, under `apps/api/data/allocation/<month>/` (gitignored — real events):
 *   events.json        the `MlhEvent[]` the engine reads, plus the gaps to fix
 *   source-raw.json    the Zoho rows it came from, for tracing a bad record
 *
 * Admin corrections live in `overrides.json` beside them and are applied on top
 * of every run, so re-syncing never undoes a fix the admin made. Reported gaps
 * are exactly the ones the Prepare screen asks a person to settle.
 *
 * Credentials, as for `npm run sync:zoho`:
 *   ZOHO_ACCESS_TOKEN=...
 *   # or ZOHO_CLIENT_ID=... ZOHO_CLIENT_SECRET=... ZOHO_REFRESH_TOKEN=...
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  mapZohoEvents,
  type EventOverride,
  type ZohoApplicationRow,
  type ZohoEventRow,
} from "../src/allocation/mapZohoEvents";

const ACCOUNTS_URL = process.env.ZOHO_ACCOUNTS_URL ?? "https://accounts.zoho.com";
const CREATOR_URL = process.env.ZOHO_CREATOR_URL ?? "https://creator.zoho.com";
const ACCOUNT_OWNER = process.env.ZOHO_ACCOUNT_OWNER ?? "mlhacks";
const APP = process.env.ZOHO_APP ?? "hackathons";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "allocation");

function targetMonth(): string {
  if (process.env.MONTH && /^\d{4}-\d{2}$/.test(process.env.MONTH)) return process.env.MONTH;
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return next.toISOString().slice(0, 7);
}

function monthBounds(month: string): { first: string; last: string } {
  const [year, index] = month.split("-").map(Number);
  const first = `${month}-01`;
  const last = new Date(Date.UTC(year, index, 0)).toISOString().slice(0, 10);
  return { first, last };
}

async function accessToken(): Promise<string> {
  if (process.env.ZOHO_ACCESS_TOKEN) return process.env.ZOHO_ACCESS_TOKEN;

  const { ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN } = process.env;
  if (!ZOHO_CLIENT_ID || !ZOHO_CLIENT_SECRET || !ZOHO_REFRESH_TOKEN) {
    throw new Error("Set ZOHO_ACCESS_TOKEN, or ZOHO_CLIENT_ID + ZOHO_CLIENT_SECRET + ZOHO_REFRESH_TOKEN.");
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
  const payload = (await response.json()) as { access_token?: string };
  if (!payload.access_token) throw new Error("Zoho token refresh failed.");
  return payload.access_token;
}

async function fetchReport<T>(token: string, report: string, criteria: string): Promise<T[]> {
  const rows: T[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 200; page += 1) {
    const url = new URL(`${CREATOR_URL}/api/v2/${ACCOUNT_OWNER}/${APP}/report/${report}`);
    url.searchParams.set("criteria", criteria);
    if (cursor) url.searchParams.set("record_cursor", cursor);

    const response = await fetch(url, { headers: { Authorization: `Zoho-oauthtoken ${token}` } });
    if (!response.ok) throw new Error(`${report}: HTTP ${response.status}`);

    type ReportBody = { code?: number; message?: string; data?: T[]; record_cursor?: string };
    const payload = (await response.json()) as { data?: ReportBody };
    const body: ReportBody = payload.data ?? (payload as ReportBody);
    if (body.code !== 3000) throw new Error(`${report}: Zoho error ${body.code} ${body.message ?? ""}`);

    const pageRows = Array.isArray(body.data) ? body.data : [];
    rows.push(...pageRows);
    cursor = body.record_cursor ?? null;
    if (!cursor || pageRows.length === 0) break;
  }
  return rows;
}

/**
 * The admin's corrections live in the same `inputs.json` the board writes, so a
 * correction made in the panel survives every later sync.
 */
async function readOverrides(month: string): Promise<Record<string, EventOverride>> {
  try {
    const raw = await readFile(join(dataDir, month, "inputs.json"), "utf8");
    const parsed = JSON.parse(raw) as { events?: Record<string, EventOverride> };
    return parsed.events ?? {};
  } catch {
    return {};
  }
}

async function main() {
  const month = targetMonth();
  const { first, last } = monthBounds(month);
  const token = await accessToken();
  const range = (field: string) => `${field} >= "${first}" && ${field} <= "${last}"`;

  const [events, applications, mirror] = await Promise.all([
    fetchReport<ZohoEventRow>(token, "All_Events", range("Member_Event_Application.start_date")),
    fetchReport<ZohoApplicationRow>(token, "All_Applications", range("start_date")),
    fetchReport<ZohoApplicationRow>(token, "Mirror_Member_Event_Application", range("start_date")),
  ]);

  const overrides = await readOverrides(month);
  // Mirror rows come second so their ceremony times fill in around the city
  // and country that `All_Applications` carries.
  const mapped = mapZohoEvents({
    targetMonth: month,
    events,
    applications: [...applications, ...mirror],
    overrides,
  });

  const outDir = join(dataDir, month);
  await mkdir(outDir, { recursive: true });
  await writeFile(
    join(outDir, "events.json"),
    `${JSON.stringify({ ...mapped, generatedAt: new Date().toISOString() }, null, 2)}\n`,
    "utf8",
  );
  await writeFile(
    join(outDir, "source-raw.json"),
    `${JSON.stringify({ report: { events: "All_Events", applications: "All_Applications", mirror: "Mirror_Member_Event_Application" }, month, events, applications, mirror }, null, 2)}\n`,
    "utf8",
  );

  const blocking = mapped.issues.filter((issue) => issue.blocking);
  console.log(
    `Wrote ${join(outDir, "events.json")}\n  ${mapped.events.length} member events for ${month}, ${mapped.skipped.length} skipped\n  ${mapped.issues.length} gaps (${blocking.length} blocking) · ${Object.keys(overrides).length} admin corrections applied`,
  );
  if (blocking.length) {
    for (const issue of blocking) console.log(`  · ${issue.eventName}: ${issue.message}`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
