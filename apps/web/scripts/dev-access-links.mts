/**
 * Dev only: fills `apps/api/data` with the synthetic coaChes, one access link
 * each, and one Full Time MLHer link, so the gate and the admin view can be
 * exercised without Zoho credentials or real staff data.
 *
 *   npm run dev:links -w @coach-quest/web   # or: npx vite-node apps/web/scripts/dev-access-links.mts
 *
 * It writes the same files `npm run sync:zoho` writes, with fake people:
 *   data/coach-profiles.json  (synthetic rows)
 *   data/access-tokens.json   ({ hash, role } per record)
 *   data/access-links.json    (plaintext, so links can be handed out)
 *   data/art/                 (the committed sample portraits)
 */
import { createHash, randomBytes } from "node:crypto";
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildSyntheticZohoData } from "../src/features/coach-profile/zoho/syntheticRows";

const here = dirname(fileURLToPath(import.meta.url));
const dataDir = join(here, "..", "..", "api", "data");
const artDir = join(dataDir, "art");
const webArtDir = join(here, "..", "public", "coach-art");

/** Ties each synthetic cartoon to the file the sync would have downloaded. */
const ART_SAFE = /[^a-z0-9.-]+/gi;

/**
 * A Full Time MLHer record, so the admin view has something to sign in as. No
 * staffing history is invented here: the real record and its assignments come
 * from Zoho once the sync has credentials.
 */
const fullTimeMlher = {
  ID: "fixture-full-time-1",
  Type: "Coach",
  Display_Name: "Rosendo Pili",
  First_Name: "Rosendo",
  Last_Name: "Pili",
  Preferred_Name: "Rosendo",
  Active: "true",
  Full_Time_Employee_Number: "1",
};

async function main() {
  const { staff, assignments, cartoons } = buildSyntheticZohoData();
  const everyone = [...staff, fullTimeMlher];
  await mkdir(artDir, { recursive: true });

  const artFor: Record<string, { cartoon?: string; reference?: string }> = {};
  for (const [recordId, entry] of Object.entries(cartoons)) {
    const kept: { cartoon?: string; reference?: string } = {};
    for (const [kind, path] of Object.entries(entry)) {
      if (!path) continue;
      const file = path.split("/").pop() ?? "";
      const name = `${kind}-${recordId}-${file.replace(ART_SAFE, "_")}`;
      await copyFile(join(webArtDir, file), join(artDir, name));
      kept[kind as "cartoon" | "reference"] = name;
    }
    artFor[recordId] = kept;
  }

  const links: Record<string, { token: string; role: string }> = {};
  const tokens: Record<string, { hash: string; role: string }> = {};
  for (const row of everyone) {
    const token = randomBytes(24).toString("base64url");
    const role = String(row.Full_Time_Employee_Number ?? "").trim() ? "admin" : "coach";
    links[row.ID] = { token, role };
    tokens[row.ID] = { hash: createHash("sha256").update(token, "utf8").digest("hex"), role };
  }

  await writeFile(
    join(dataDir, "coach-profiles.json"),
    `${JSON.stringify({ generatedAt: new Date().toISOString(), reports: { staff: "synthetic", assignments: "synthetic" }, staff: everyone, assignments, cartoons: artFor }, null, 2)}\n`,
    "utf8",
  );
  await writeFile(join(dataDir, "access-tokens.json"), `${JSON.stringify(tokens, null, 2)}\n`, "utf8");
  await writeFile(join(dataDir, "access-links.json"), `${JSON.stringify(links, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });

  const line = (row: unknown, role: string) => `  ${String((row as { Display_Name: string }).Display_Name).padEnd(16)} ${role.padEnd(6)} ?t=${links[(row as { ID: string }).ID].token}`;
  console.log(`\n${everyone.length} synthetic people in ${dataDir}\n`);
  for (const row of staff) console.log(line(row, "coach"));
  for (const row of [fullTimeMlher]) console.log(line(row, "admin"));
  console.log("\n  locked   ?            no link\n  review   ?demo=1       synthetic directory, no API\n");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
