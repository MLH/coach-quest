import { createHash, timingSafeEqual } from "node:crypto";

/**
 * A coaCh's access link carries a random token; the server keeps only its hash,
 * the same way a password store does, so a copy of `access-tokens.json` cannot
 * be turned back into working links. The plaintext lives in `access-links.json`
 * long enough for ops to send each person their link.
 *
 * Each entry also carries a role: `coach` sees one profile, `admin` is a Full
 * Time MLHer who also browses the coaCh directory.
 */
export const COACH = "coach";
export const ADMIN = "admin";

export function hashToken(token) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function sameHash(a, b) {
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Older files store a bare hash string; treat those as coaCh links. */
export function entryOf(value) {
  if (typeof value === "string") return { hash: value, role: COACH };
  if (value && typeof value.hash === "string") return { hash: value.hash, role: value.role === ADMIN ? ADMIN : COACH };
  return null;
}

/**
 * The record a token unlocks and the role it carries, or null. Every stored hash
 * is compared so the time taken does not depend on which coaCh the token is for.
 */
export function accessForToken(tokens, token) {
  if (typeof token !== "string" || token.length < 16) return null;
  const wanted = hashToken(token);
  let found = null;
  for (const [recordId, value] of Object.entries(tokens ?? {})) {
    const entry = entryOf(value);
    if (entry && sameHash(entry.hash, wanted)) found = { recordId, role: entry.role };
  }
  return found;
}

/** Convenience for callers that only need the id. */
export function recordIdForToken(tokens, token) {
  return accessForToken(tokens, token)?.recordId ?? null;
}

/**
 * Who gets the directory: a Full Time MLHer. `Types` is the reliable signal —
 * staff records often leave `Full_Time_Employee_Number` blank while still
 * listing "Full-Time MLHer" — so either one counts.
 */
export function roleForStaffRow(row) {
  const employeeNumber = typeof row?.Full_Time_Employee_Number === "string" ? row.Full_Time_Employee_Number.trim() : "";
  const types = Array.isArray(row?.Types) ? row.Types : [];
  return employeeNumber || types.includes("Full-Time MLHer") ? ADMIN : COACH;
}
