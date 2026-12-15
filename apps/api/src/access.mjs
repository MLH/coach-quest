import { createHash, timingSafeEqual } from "node:crypto";

/**
 * A coaCh's access link carries a random token; the server keeps only its hash,
 * the same way a password store does, so a copy of `access-tokens.json` cannot
 * be turned back into working links. The plaintext lives in `access-links.json`
 * long enough for ops to send each person their link.
 */
export function hashToken(token) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function sameHash(a, b) {
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * The record id a token unlocks, or null. Every stored hash is compared so the
 * time taken does not depend on which coaCh the token belongs to.
 */
export function recordIdForToken(tokens, token) {
  if (typeof token !== "string" || token.length < 16) return null;
  const wanted = hashToken(token);
  let found = null;
  for (const [recordId, hash] of Object.entries(tokens ?? {})) {
    if (typeof hash === "string" && sameHash(hash, wanted)) found = recordId;
  }
  return found;
}
