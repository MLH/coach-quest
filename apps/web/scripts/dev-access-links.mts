/**
 * Dev only: fills `apps/api/data` with the synthetic coaChes and one access link
 * each, so the gate can be exercised without Zoho credentials or real staff data.
 *
 *   npm run dev:links -w @coach-quest/web   # or: npx vite-node apps/web/scripts/dev-access-links.mts
 *
 * It writes the same files `npm run sync:zoho` writes, with fake people:
 *   data/coach-profiles.json  (synthetic rows)
 *   data/access-tokens.json   (sha256 of each link's token)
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

async function main() {
  const { staff, assignments, cartoons } = buildSyntheticZohoData();
  await mkdir(artDir, { recursive: true });

  const artFor: Record<string, { cartoon?: string; reference?: string }> = {};
  for (const [recordId, entry] of Object.entries(cartoons)) {
    const kept: { cartoon?: string; reference?: string } = {};
    for (const [kind, path] of Object.entries(entry)) {
      if (!path) continue;
      const name = `${kind}-${recordId}-${path.split("/").pop()?.replace(ART_SAFE, "_") ?? "art.svg"}`;
      await copyFile(join(webArtDir, path.split("/").pop() ?? ""), join(artDir, name));
      kept[kind as "cartoon" | "reference"] = name;
    }
    artFor[recordId] = kept;
  }

  const links: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  for (const row of staff) {
    const token = randomBytes(24).toString("base64url");
    links[row.ID] = token;
    tokens[row.ID] = createHash("sha256").update(token, "utf8").digest("hex");
  }

  await writeFile(
    join(dataDir, "coach-profiles.json"),
    `${JSON.stringify({ generatedAt: new Date().toISOString(), reports: { staff: "synthetic", assignments: "synthetic" }, staff, assignments, cartoons: artFor }, null, 2)}\n`,
    "utf8",
  );
  await writeFile(join(dataDir, "access-tokens.json"), `${JSON.stringify(tokens, null, 2)}\n`, "utf8");
  await writeFile(join(dataDir, "access-links.json"), `${JSON.stringify(links, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });

  console.log(`\n${staff.length} synthetic coaChes in ${dataDir}\n`);
  for (const row of staff) {
    console.log(`  ${String(row.Display_Name).padEnd(16)} ?t=${links[row.ID]}`);
  }
  console.log(`\n  locked (no link)  /?            \n  review build      /?demo=1\n`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
