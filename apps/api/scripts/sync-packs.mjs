#!/usr/bin/env node
/**
 * Imports the event packs: the boxes of equipment that ship to each event, with
 * the status and tracking Zoho Creator's ShipStation reports hold.
 *
 *   npm run sync:packs
 *
 * Writes `apps/api/data/packs.json` (gitignored — real events):
 *   { generatedAt, packs: { "<event key>": { status, progress, carrier, tracking[], ... } } }
 *
 * Credentials, as for `npm run sync:zoho`:
 *   ZOHO_ACCESS_TOKEN=...
 *   # or ZOHO_CLIENT_ID=... ZOHO_CLIENT_SECRET=... ZOHO_REFRESH_TOKEN=...
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { attachPackages, packsFor, readPackage, readShipment } from "../src/packs.mjs";

const ACCOUNTS_URL = process.env.ZOHO_ACCOUNTS_URL ?? "https://accounts.zoho.com";
const CREATOR_URL = process.env.ZOHO_CREATOR_URL ?? "https://creator.zoho.com";
const ACCOUNT_OWNER = process.env.ZOHO_ACCOUNT_OWNER ?? "mlhacks";
const APP = process.env.ZOHO_APP ?? "hackathons";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");

async function accessToken() {
  if (process.env.ZOHO_ACCESS_TOKEN) return process.env.ZOHO_ACCESS_TOKEN;

  const { ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN } = process.env;
  if (!ZOHO_CLIENT_ID || !ZOHO_CLIENT_SECRET || !ZOHO_REFRESH_TOKEN) {
    throw new Error("Set ZOHO_ACCESS_TOKEN, or ZOHO_CLIENT_ID + ZOHO_CLIENT_SECRET + ZOHO_REFRESH_TOKEN.");
  }

  const response = await fetch(`${ACCOUNTS_URL}/oauth/v2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: ZOHO_CLIENT_ID,
      client_secret: ZOHO_CLIENT_SECRET,
      refresh_token: ZOHO_REFRESH_TOKEN,
      grant_type: "refresh_token",
    }),
  });
  const payload = await response.json();
  if (!payload.access_token) throw new Error(`Zoho token refresh failed: ${payload.error ?? response.status}`);
  return payload.access_token;
}

async function fetchReport(token, report) {
  const rows = [];
  let cursor = null;
  for (let page = 0; page < 200; page += 1) {
    const url = new URL(`${CREATOR_URL}/api/v2/${ACCOUNT_OWNER}/${APP}/report/${report}`);
    if (cursor) url.searchParams.set("record_cursor", cursor);

    const response = await fetch(url, { headers: { Authorization: `Zoho-oauthtoken ${token}` } });
    if (!response.ok) throw new Error(`${report}: HTTP ${response.status}`);

    const payload = await response.json();
    const body = payload.data ?? payload;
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
  // The shipments carry the status and dates; the packages carry the tracking
  // numbers, in their own report. Both are needed to answer "where is the box?".
  const [shipmentRows, packageRows] = await Promise.all([
    fetchReport(token, "All_Shipments"),
    fetchReport(token, "Packages_Report"),
  ]);
  const withTracking = attachPackages(
    shipmentRows.map(readShipment).filter((shipment) => shipment.event),
    packageRows.map(readPackage),
  );
  const shipments = withTracking;
  const packs = packsFor(shipments);

  await mkdir(dataDir, { recursive: true });
  await writeFile(
    join(dataDir, "packs.json"),
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        reports: ["All_Shipments", "Packages_Report"],
        shipments: shipments.length,
        events: Object.keys(packs).length,
        packs,
      },
      null,
      2,
    )}\n`,
  );

  const byStatus = {};
  for (const pack of Object.values(packs)) byStatus[pack.status] = (byStatus[pack.status] ?? 0) + 1;
  const tracked = shipments.filter((shipment) => shipment.tracking.length).length;
  console.log(
    `Wrote packs.json\n  ${shipments.length} shipments over ${Object.keys(packs).length} events, ${tracked} with tracking\n  ${JSON.stringify(byStatus)}`,
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
