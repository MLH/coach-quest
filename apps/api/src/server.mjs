/**
 * Serves one coaCh profile per access link.
 *
 * The Zoho snapshot and the token hashes live beside this server and never in
 * the web bundle: the browser used to download every profile, so any check in
 * the client was decoration. Here a request without a valid token gets nothing.
 *
 *   GET /api/health
 *   GET /api/session?token=<token>   -> that coaCh's rows only
 *   GET /api/art?token=<token>&name=<file>  -> one of that coaCh's art files
 *
 * Data files, written by `npm run sync:zoho` (both gitignored):
 *   data/coach-profiles.json   the Zoho report rows the sync downloaded
 *   data/access-tokens.json    { recordId: sha256(token) }
 */
import { createReadStream } from "node:fs";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { recordIdForToken } from "./access.mjs";

// `PORT` is set for other services on a Capy machine, so this one asks for its own.
const PORT = Number(process.env.API_PORT ?? 4000);
const ORIGIN = process.env.WEB_ORIGIN ?? "";
const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const artDir = join(dataDir, "art");

const CONTENT_TYPES = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", svg: "image/svg+xml" };

/** Re-read a data file only when the sync has rewritten it. */
const cache = new Map();

async function readJson(name) {
  const path = join(dataDir, name);
  try {
    const body = await readFile(path, "utf8");
    const stamp = `${body.length}:${body.slice(0, 64)}`;
    const hit = cache.get(name);
    if (hit && hit.stamp === stamp) return hit.value;
    const value = JSON.parse(body);
    cache.set(name, { stamp, value });
    return value;
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}

function send(response, status, body) {
  const payload = JSON.stringify(body);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(payload),
    ...(ORIGIN ? { "Access-Control-Allow-Origin": ORIGIN, Vary: "Origin" } : {}),
  });
  response.end(payload);
}


/**
 * Art is served per coaCh, not from the public directory: the cartoon of every
 * other person is not something a link holder should be able to fetch. Only the
 * files the snapshot lists for that record are reachable.
 */
async function serveArt(url, response) {
  try {
    const [tokens, snapshot] = await Promise.all([readJson("access-tokens.json"), readJson("coach-profiles.json")]);
    const recordId = recordIdForToken(tokens ?? {}, url.searchParams.get("token") ?? "");
    const name = url.searchParams.get("name") ?? "";
    const allowed = recordId ? Object.values(snapshot?.cartoons?.[recordId] ?? {}) : [];
    if (!recordId || !allowed.includes(name)) {
      send(response, 404, { error: "not_found" });
      return;
    }

    const path = join(artDir, name);
    const info = await stat(path);
    const type = CONTENT_TYPES[name.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream";
    response.writeHead(200, {
      "Content-Type": type,
      "Content-Length": info.size,
      "Cache-Control": "private, max-age=300",
      ...(ORIGIN ? { "Access-Control-Allow-Origin": ORIGIN, Vary: "Origin" } : {}),
    });
    createReadStream(path).pipe(response);
  } catch {
    send(response, 404, { error: "not_found" });
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);

  if (request.method === "OPTIONS") {
    response.writeHead(204, {
      ...(ORIGIN ? { "Access-Control-Allow-Origin": ORIGIN, Vary: "Origin" } : {}),
      "Access-Control-Allow-Headers": "content-type",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
    });
    response.end();
    return;
  }

  if (url.pathname === "/api/health") {
    send(response, 200, { ok: true });
    return;
  }

  if (url.pathname === "/api/art") {
    await serveArt(url, response);
    return;
  }

  if (url.pathname !== "/api/session") {
    send(response, 404, { error: "not_found" });
    return;
  }

  try {
    const [tokens, snapshot] = await Promise.all([readJson("access-tokens.json"), readJson("coach-profiles.json")]);
    if (!tokens || !snapshot) {
      send(response, 503, { error: "no_snapshot", message: "Run `npm run sync:zoho` on the server first." });
      return;
    }

    const recordId = recordIdForToken(tokens, url.searchParams.get("token") ?? "");
    const staff = recordId ? snapshot.staff.find((row) => row.ID === recordId) : null;
    if (!recordId || !staff) {
      send(response, 401, { error: "invalid_token" });
      return;
    }

    send(response, 200, {
      generatedAt: snapshot.generatedAt,
      staff,
      assignments: (snapshot.assignments ?? []).filter((row) => row.Staff?.ID === recordId),
      art: snapshot.cartoons?.[recordId] ?? null,
    });
  } catch (error) {
    console.error(error);
    send(response, 500, { error: "server_error" });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`coaCh profile API on http://0.0.0.0:${PORT} (data: ${dataDir})`);
});
