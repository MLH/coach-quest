/**
 * Board storage for one month of allocation.
 *
 * A month is three documents beside each other under `data/allocation/<month>/`
 * (gitignored, like the rest of `apps/api/data`):
 *
 *   events.json    written by `npm run sync:allocation` — what Zoho says, plus the gaps
 *   inputs.json    what only the panel knows: admin corrections per event, each
 *                  coaCh's allocation inputs, and their availability submissions
 *   board.json     the run, the admin's decisions, and the append-only audit log
 *
 * Writes are atomic (write then rename) so a reader never sees half a board, and
 * every change is a new audit entry rather than an edit to history — the record
 * of who changed what, when and why is the point of the doc.
 */
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
/** Tests point this at a scratch directory. */
export const dataRoot = process.env.ALLOCATION_DATA_DIR ?? join(here, "..", "..", "data", "allocation");

/** A month is always "YYYY-MM": it is used as a path segment. */
export function assertMonth(month) {
  if (typeof month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error("month must be YYYY-MM");
  }
  return month;
}

export function monthDir(month) {
  return join(dataRoot, assertMonth(month));
}

export async function readJson(path) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}

async function writeJson(path, value) {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  await rename(temporary, path);
}

export const readImport = (month) => readJson(join(monthDir(month), "events.json"));
export const readInputs = (month) => readJson(join(monthDir(month), "inputs.json"));
export const readBoard = (month) => readJson(join(monthDir(month), "board.json"));
export const saveBoard = (month, board) => writeJson(join(monthDir(month), "board.json"), board);
export const saveInputs = (month, inputs) => writeJson(join(monthDir(month), "inputs.json"), inputs);

export function emptyInputs() {
  return { events: {}, coaches: {}, availability: {} };
}

/**
 * One line added to the board's history. `reason` is what the admin wrote — the
 * brief makes it optional, so an empty string is a real answer, not a gap.
 */
export function auditEntry({ actor, action, eventId = null, detail = "", reason = "", before = null, after = null }) {
  return {
    at: new Date().toISOString(),
    actor,
    action,
    ...(eventId ? { eventId } : {}),
    detail,
    ...(reason ? { reason } : {}),
    ...(before === null ? {} : { before }),
    ...(after === null ? {} : { after }),
  };
}

export function withAudit(board, entry) {
  return { ...board, updatedAt: entry.at, audit: [...(board.audit ?? []), entry] };
}

/** Merge a partial inputs document over what is stored, never dropping siblings. */
export function mergeInputs(current, patch) {
  const base = current ?? emptyInputs();
  return {
    events: { ...(base.events ?? {}), ...(patch.events ?? {}) },
    coaches: { ...(base.coaches ?? {}), ...(patch.coaches ?? {}) },
    availability: { ...(base.availability ?? {}), ...(patch.availability ?? {}) },
  };
}

/** An event's decision, defaulting to "proposed" so a fresh board needs no setup. */
export function decisionFor(board, eventId) {
  return board?.decisions?.[eventId] ?? { status: "proposed" };
}
