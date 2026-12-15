#!/usr/bin/env node
/**
 * Generates coaCh profiles from Zoho Creator.
 *
 * Reads two reports from the `hackathons` app (workspace `mlhacks`) and writes the
 * raw rows to `apps/api/data/coach-profiles.json`, where the API reads them. They
 * stay out of the web bundle on purpose: the browser used to download every
 * profile, so a check in the client was decoration. Both the snapshot and the art
 * are gitignored — they hold real staff data and belong on a server.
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
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ACCOUNTS_URL = process.env.ZOHO_ACCOUNTS_URL ?? "https://accounts.zoho.com";
const CREATOR_URL = process.env.ZOHO_CREATOR_URL ?? "https://creator.zoho.com";
const ACCOUNT_OWNER = process.env.ZOHO_ACCOUNT_OWNER ?? "mlhacks";
const APP = process.env.ZOHO_APP ?? "hackathons";

const REPORTS = {
  staff: "Staff_Report",
  assignments: "All_Member_Event_Assignments",
  /** The Staff view that actually carries the cartoon uploads. */
  cartoons: "Staff_Report_Cartoons",
};

/** Only coaChes; the same Staff form also holds Event Staff, Streamers and other MLHers. */
const STAFF_CRITERIA = 'Type == "Coach"';

const apiDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "api", "data");
const outFile = join(apiDir, "coach-profiles.json");
const artDir = join(apiDir, "art");
/** Plaintext links, for sending each coaCh theirs; the API only sees the hashes. */
const linksFile = join(apiDir, "access-links.json");
const tokensFile = join(apiDir, "access-tokens.json");

/**
 * Field order matters, checked against the Staff Report (Cartoons) view:
 * `MLHer_Cartoon` is empty across the view, `MLHer_Cartoon_Raw_File` holds the
 * cartoon PNG, `MLHer_Cartoon1` is usually the headshot it was drawn from, and
 * the reference photos are the rawest fallback.
 */
const CARTOON_FIELDS = ["MLHer_Cartoon_Raw_File", "MLHer_Cartoon", "MLHer_Cartoon1"];
const REFERENCE_FIELDS = ["Reference_Photo_1", "Reference_Photo_2", "Reference_Photo_3"];

/** Browsers cannot display HEIC, so those reference photos are skipped. */
const WEB_IMAGE = /\.(png|jpe?g|gif|webp|svg|avif)$/i;

/**
 * Creator answers a file field with a path inside the API, not a public URL, and
 * the download needs the same OAuth token. So the sync copies the files next to
 * the snapshot; a deployed apps/api would upload them to object storage instead.
 */
async function downloadFile(token, relativePath) {
  const url = relativePath.startsWith("http") ? relativePath : `${CREATOR_URL}${relativePath}`;
  const response = await fetch(url, { headers: { Authorization: `Zoho-oauthtoken ${token}` } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

function firstFile(row, fields) {
  for (const field of fields) {
    const value = row[field];
    if (typeof value === "string" && value.startsWith("/") && WEB_IMAGE.test(value)) return value;
  }
  return null;
}

function extensionOf(relativePath) {
  const filepath = new URL(relativePath, CREATOR_URL).searchParams.get("filepath") ?? relativePath;
  return (/\.(png|jpe?g|gif|webp|svg|avif)$/i.exec(filepath)?.[0] ?? ".png").toLowerCase().replace(".jpeg", ".jpg");
}

async function collectCartoons(token, staff, artRows) {
  await mkdir(artDir, { recursive: true });
  const cartoons = {};
  let downloaded = 0;
  for (const staffRow of staff) {
    // The cartoon columns live in their own view; fall back to the staff row.
    const row = artRows.get(staffRow.ID) ?? staffRow;
    const cartoonPath = firstFile(row, CARTOON_FIELDS);
    const referencePath = firstFile(row, REFERENCE_FIELDS);
    if (!cartoonPath && !referencePath) continue;
    const entry = {};
    for (const [key, path] of [["cartoon", cartoonPath], ["reference", referencePath]]) {
      if (!path) continue;
      const fileName = `${key}-${row.ID}${extensionOf(path)}`;
      try {
        await writeFile(join(artDir, fileName), await downloadFile(token, path));
        entry[key] = fileName;
        downloaded += 1;
      } catch (error) {
        console.warn(`  ${key} for ${row.ID} skipped: ${error instanceof Error ? error.message : error}`);
      }
    }
    if (Object.keys(entry).length > 0) cartoons[row.ID] = entry;
  }
  return { cartoons, downloaded };
}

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

    const response = await fetch(url, { headers: { Authorization: `Zoho-oauthtoken ${token}` } });
    if (!response.ok) throw new Error(`${report}: HTTP ${response.status} ${await response.text()}`);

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

/**
 * One access link per coaCh, kept across runs so a link already sent keeps
 * working. The API is given the SHA-256 of each token and the role it carries:
 * staff with a `Full_Time_Employee_Number` get `admin`, which also opens the
 * coaCh directory. The plaintext file is only for mailing links out, and can be
 * deleted once everyone has theirs.
 */
async function mintAccessLinks(staff) {
  let existing = {};
  try {
    existing = JSON.parse(await readFile(linksFile, "utf8"));
  } catch {
    existing = {};
  }

  const links = {};
  const hashes = {};
  let minted = 0;
  for (const row of staff) {
    const previous = existing[row.ID];
    const kept = typeof previous === "string" ? previous : previous?.token;
    const token = typeof kept === "string" && kept.length >= 32 ? kept : randomBytes(24).toString("base64url");
    if (token !== kept) minted += 1;
    // A Full Time MLHer staffs coaChes, so their link also opens the directory.
    const role = typeof row.Full_Time_Employee_Number === "string" && row.Full_Time_Employee_Number.trim() ? "admin" : "coach";
    links[row.ID] = { token, role };
    hashes[row.ID] = { hash: createHash("sha256").update(token, "utf8").digest("hex"), role };
  }

  await writeFile(linksFile, `${JSON.stringify(links, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
  await writeFile(tokensFile, `${JSON.stringify(hashes, null, 2)}\n`, "utf8");
  return { minted, total: Object.keys(links).length };
}

async function main() {
  const token = await accessToken();
  const [staff, assignments, artRows] = await Promise.all([
    fetchReport(token, REPORTS.staff, STAFF_CRITERIA),
    fetchReport(token, REPORTS.assignments, STAFF_CRITERIA),
    fetchReport(token, REPORTS.cartoons, STAFF_CRITERIA),
  ]);

  const coachIds = new Set(staff.map((row) => row.ID));
  const { cartoons, downloaded } = await collectCartoons(
    token,
    staff,
    new Map(artRows.map((row) => [row.ID, row])),
  );
  const snapshot = {
    generatedAt: new Date().toISOString(),
    reports: REPORTS,
    staff,
    assignments: assignments.filter((row) => coachIds.has(row.Staff?.ID)),
    cartoons,
  };

  await mkdir(dirname(outFile), { recursive: true });
  await writeFile(outFile, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");
  const links = await mintAccessLinks(staff);

  console.log(
    `Wrote ${outFile}\n  ${staff.length} coaChes, ${snapshot.assignments.length} assignments, ${downloaded} art files in ${artDir}\n  ${links.total} access links (${links.minted} new) in ${linksFile}`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
