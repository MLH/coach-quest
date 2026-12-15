/**
 * Serves one coaCh profile per access link, and the coaCh directory to a Full
 * Time MLHer.
 *
 * The Zoho snapshot and the token hashes live beside this server and never in
 * the web bundle: the browser used to download every profile, so any check in
 * the client was decoration. Here a request without a valid token gets nothing.
 *
 *   GET /api/health
 *   GET /api/session?token=<token>            that person's own profile
 *   GET /api/directory?token=<token>          coaCh rail (admin only)
 *   GET /api/profile?token=<token>&id=<id>    one coaCh (admin only)
 *   GET /api/art?token=<token>&name=<file>    an art file the token may see
 *
 * Data files, written by `npm run sync:zoho` (both gitignored):
 *   data/coach-profiles.json   the Zoho report rows the sync downloaded
 *   data/access-tokens.json    { recordId: { hash, role } }
 */
import { createReadStream } from "node:fs";
import { createServer } from "node:http";
import { readdir, readFile, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ADMIN, accessForToken } from "./access.mjs";

// `PORT` is set for other services on a Capy machine, so this one asks for its own.
const PORT = Number(process.env.API_PORT ?? 4000);
const ORIGIN = process.env.WEB_ORIGIN ?? "";
const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const artDir = join(dataDir, "art");
const allocationDir = join(dataDir, "allocation");

const CONTENT_TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
};

/** Re-read a data file only when the sync has rewritten it. */
const cache = new Map();

async function readJson(name) {
  const path = join(dataDir, name);
  try {
    // mtime, not length plus a prefix: an edit deep inside the file has to show.
    const info = await stat(path);
    const stamp = `${info.mtimeMs}:${info.size}`;
    const body = await readFile(path, "utf8");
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

const str = (value) => (typeof value === "string" ? value : "");

/**
 * The allocation import holds each member event's own city and country, which is
 * a better destination than the hotel Zoho books — so the newest month is loaded
 * and matched onto assignments by event name. Absent until `sync:allocation` has
 * run, which is why every lookup falls back to the hotel.
 */
async function readAllocationEvents() {
  try {
    const months = (await readdir(allocationDir)).sort();
    for (const month of months.reverse()) {
      const raw = await readFile(join(allocationDir, month, "events.json"), "utf8");
      const parsed = JSON.parse(raw);
      const events = Array.isArray(parsed?.events) ? parsed.events : [];
      const byName = new Map();
      for (const event of events) {
        if (event?.name) byName.set(String(event.name).toLowerCase(), event);
        if (event?.id) byName.set(String(event.id), event);
      }
      return byName;
    }
  } catch {
    // No import yet: the map falls back to the hotel the assignment carries.
  }
  return new Map();
}

/** Attach the event's own city and coordinates when the allocation import has them. */
function withEventLocation(assignments, eventsByName) {
  return assignments.map((row) => {
    const identifier = row?.Events?.Identifier;
    const event = (identifier && eventsByName.get(String(identifier).toLowerCase())) || eventsByName.get(String(row?.Events?.ID ?? ""));
    if (!event) return row;
    return {
      ...row,
      Event_City: event.city ?? "",
      Event_Country: event.country ?? "",
      Event_Lat: typeof event.lat === "number" ? event.lat : null,
      Event_Lng: typeof event.lng === "number" ? event.lng : null,
    };
  });
}

/** One coaCh as the app maps it: their staff row, their assignments, their art. */
function profilePayload(snapshot, recordId, role, eventsByName = new Map()) {
  const staff = snapshot.staff.find((row) => row.ID === recordId);
  if (!staff) return null;
  const mine = (snapshot.assignments ?? []).filter((row) => row.Staff?.ID === recordId);
  return {
    role,
    generatedAt: snapshot.generatedAt,
    staff,
    assignments: withEventLocation(mine, eventsByName),
    art: snapshot.cartoons?.[recordId] ?? null,
  };
}

/** No phone numbers, no emails: a rail only needs enough to recognise someone. */
function directoryEntries(snapshot) {
  const counts = new Map();
  for (const row of snapshot.assignments ?? []) {
    const id = row.Staff?.ID;
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return snapshot.staff
    .map((row) => ({
      id: row.ID,
      displayName: str(row.Display_Name) || `${str(row.First_Name)} ${str(row.Last_Name)}`.trim(),
      preferredName: str(row.Preferred_Name),
      league: str(row.League),
      assignments: Number(str(row.Number_of_Assignments)) || counts.get(row.ID) || 0,
      countryCode: str(row.Address_Country_Code),
      subdivision: str(row.Address_Region),
    }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
}

/**
 * Art is served per coaCh, not from the public directory: the cartoon of every
 * other person is not something a link holder should be able to fetch. Only the
 * files the snapshot lists for that record are reachable, and an admin may read
 * any record they are browsing.
 */
async function serveArt(url, response) {
  try {
    const [tokens, snapshot] = await Promise.all([readJson("access-tokens.json"), readJson("coach-profiles.json")]);
    const access = accessForToken(tokens ?? {}, url.searchParams.get("token") ?? "");
    const name = url.searchParams.get("name") ?? "";
    if (!access || !snapshot) {
      send(response, 404, { error: "not_found" });
      return;
    }

    const allowed =
      access.role === ADMIN
        ? Object.values(snapshot.cartoons ?? {}).flatMap((entry) => Object.values(entry))
        : Object.values(snapshot.cartoons?.[access.recordId] ?? {});
    if (!allowed.includes(name) || name.includes("/") || name.includes("..")) {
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

  try {
    const [tokens, snapshot] = await Promise.all([readJson("access-tokens.json"), readJson("coach-profiles.json")]);
    if (!tokens || !snapshot) {
      send(response, 503, { error: "no_snapshot", message: "Run `npm run sync:zoho` on the server first." });
      return;
    }

    const access = accessForToken(tokens, url.searchParams.get("token") ?? "");
    if (!access) {
      send(response, 401, { error: "invalid_token" });
      return;
    }

    if (url.pathname === "/api/session") {
      const payload = profilePayload(snapshot, access.recordId, access.role, await readAllocationEvents());
      if (!payload) {
        send(response, 401, { error: "invalid_token" });
        return;
      }
      send(response, 200, payload);
      return;
    }

    if (url.pathname === "/api/directory" || url.pathname === "/api/profile") {
      if (access.role !== ADMIN) {
        send(response, 403, { error: "not_admin" });
        return;
      }
      if (url.pathname === "/api/directory") {
        send(response, 200, { entries: directoryEntries(snapshot) });
        return;
      }
      const recordId = url.searchParams.get("id") ?? "";
      const payload = profilePayload(snapshot, recordId, access.role, await readAllocationEvents());
      if (!payload) {
        send(response, 404, { error: "not_found" });
        return;
      }
      send(response, 200, payload);
      return;
    }

    send(response, 404, { error: "not_found" });
  } catch (error) {
    console.error(error);
    send(response, 500, { error: "server_error" });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`coaCh profile API on http://0.0.0.0:${PORT} (data: ${dataDir})`);
});
