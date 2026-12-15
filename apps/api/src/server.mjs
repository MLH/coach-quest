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
 * Allocation board (admin, except a coaCh's own availability):
 *
 *   GET  /api/allocation/month?month=YYYY-MM          import, inputs and board
 *   POST /api/allocation/run                          run the engine, keep the board
 *   POST /api/allocation/inputs                       admin corrections for events/coaChes
 *   POST /api/allocation/availability                 a coaCh's own submissions
 *   POST /api/allocation/approve                      approve one event
 *   POST /api/allocation/reopen                       move an approved event back to proposed
 *   POST /api/allocation/approve-all                  approve every event with no open issues
 *   POST /api/allocation/override                     put a chosen coaCh in a slot
 *   POST /api/allocation/tie                          pick one of the two tie options
 *   GET  /api/allocation/candidates?month&eventId&slot  who else could take a slot
 *   GET  /api/allocation/notices?month&coachId         one coaCh's assignment notes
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
import { DEMO_RECORD_ID, demoSnapshot, isDemoToken } from "./demo.mjs";
import {
  assertMonth,
  auditEntry,
  decisionFor,
  emptyInputs,
  mergeInputs,
  readBoard,
  readImport,
  readInputs,
  saveBoard,
  saveInputs,
  withAudit,
} from "./allocation/store.mjs";
import { buildCoaches } from "./allocation/coaches.mjs";
import {
  approveAllClean,
  assignmentNotice,
  boardContext,
  eligiblePeople,
  overrideSlot,
  pickTie,
} from "./allocation/actions.mjs";
import {
  applyEventOverrides,
  firstMondayOf,
  geminiConfigured,
  geminiFromEnv,
  inputsHash,
  monthBefore,
  runMonth,
} from "./allocation/run.mjs";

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

/**
 * Attach what we know about each assignment's event: its own city and
 * coordinates from the allocation import, and its event pack from the shipments
 * Zoho holds (`sync:packs` writes those).
 */
function withEventLocation(assignments, eventsByName, packs = {}) {
  return assignments.map((row) => {
    const identifier = row?.Events?.Identifier;
    const event = (identifier && eventsByName.get(String(identifier).toLowerCase())) || eventsByName.get(String(row?.Events?.ID ?? ""));
    const pack = packs[String(identifier ?? "").toLowerCase()] ?? null;
    if (!event && !pack) return row;
    return {
      ...row,
      Event_City: event?.city ?? "",
      Event_Country: event?.country ?? "",
      Event_Lat: typeof event?.lat === "number" ? event.lat : null,
      Event_Lng: typeof event?.lng === "number" ? event.lng : null,
      Event_Pack_Status: pack?.status ?? str(event?.packStatus),
      Event_Pack_Progress: typeof pack?.progress === "number" ? pack.progress : null,
      Event_Pack_Carrier: pack?.carrier ?? "",
      Event_Pack_Tracking: Array.isArray(pack?.tracking) ? pack.tracking.join(", ") : "",
      Event_Pack_Shipped_At: pack?.shippedAt ?? "",
      Event_Pack_Shipments: pack ? `${pack.shipped}/${pack.shipments}` : "",
    };
  });
}

/** One coaCh as the app maps it: their staff row, their assignments, their art. */
function profilePayload(snapshot, recordId, role, eventsByName = new Map(), packs = {}) {
  const staff = snapshot.staff.find((row) => row.ID === recordId);
  if (!staff) return null;
  const mine = (snapshot.assignments ?? []).filter((row) => row.Staff?.ID === recordId);
  return {
    role,
    generatedAt: snapshot.generatedAt,
    staff,
    assignments: withEventLocation(mine, eventsByName, packs),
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


const ALLOCATION_BASE = "/api/allocation/";

/** Bodies are small JSON documents; refuse anything that clearly is not. */
async function readBody(request, limit = 1_000_000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw Object.assign(new Error("body_too_large"), { status: 413 });
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function monthFrom(value, response) {
  try {
    return assertMonth(value);
  } catch {
    send(response, 400, { error: "bad_month", message: "month must be YYYY-MM" });
    return null;
  }
}

/**
 * What the Prepare and Board screens read in one call: the import with its
 * gaps, the admin's inputs, and the board if this month has been run.
 */
async function allocationMonth(month) {
  const [imported, inputs, board] = await Promise.all([
    readImport(month),
    readInputs(month),
    readBoard(month),
  ]);
  return {
    month,
    gemini: geminiConfigured(),
    import: imported
      ? {
          generatedAt: imported.generatedAt ?? null,
          events: imported.events ?? [],
          issues: imported.issues ?? [],
          skipped: imported.skipped ?? [],
        }
      : null,
    inputs: inputs ?? emptyInputs(),
    board: board ?? null,
  };
}

/**
 * A run replaces the proposals it was given. Approvals survive only when the
 * event's proposed staff are exactly what they were — anything else goes back to
 * proposed, because an approval of a different allocation is not an approval.
 */
function carryApprovals(previous, next) {
  const decisions = {};
  const kept = [];
  const reset = [];
  for (const proposal of next.proposals) {
    const was = previous?.decisions?.[proposal.eventId];
    const before = previous?.proposals?.find((item) => item.eventId === proposal.eventId);
    const sameStaff =
      before &&
      JSON.stringify(before.slots.map((slot) => slot.coachId)) ===
        JSON.stringify(proposal.slots.map((slot) => slot.coachId));
    if (was?.status === "approved" && sameStaff) {
      decisions[proposal.eventId] = was;
      kept.push(proposal.eventId);
    } else if (was?.status === "approved") {
      reset.push(proposal.eventId);
    }
  }
  return { decisions, kept, reset };
}

async function handleAllocation(url, request, response, access, snapshot) {
  const action = url.pathname.slice(ALLOCATION_BASE.length).replace(/\/+$/, "");

  if (request.method === "GET" && action === "month") {
    if (access.role !== ADMIN) {
      send(response, 403, { error: "not_admin" });
      return;
    }
    const month = monthFrom(url.searchParams.get("month"), response);
    if (!month) return;
    send(response, 200, await allocationMonth(month));
    return;
  }

  if (request.method === "GET" && action === "candidates") {
    if (access.role !== ADMIN) {
      send(response, 403, { error: "not_admin" });
      return;
    }
    const month = monthFrom(url.searchParams.get("month"), response);
    if (!month) return;
    const board = await readBoard(month);
    if (!board) {
      send(response, 404, { error: "no_board" });
      return;
    }
    const inputs = (await readInputs(month)) ?? emptyInputs();
    const { ctx, infoById } = boardContext({ board, staff: snapshot.staff ?? [], assignments: snapshot.assignments ?? [], inputs });
    const eventId = url.searchParams.get("eventId") ?? "";
    const info = infoById.get(eventId);
    if (!info) {
      send(response, 404, { error: "unknown_event" });
      return;
    }
    const index = Number(url.searchParams.get("slot") ?? "0");
    const proposal = board.proposals.find((item) => item.eventId === eventId);
    const current = proposal?.slots?.[index]?.coachId ?? null;
    const ranked = proposal?.slots?.[index]?.alternatives ?? [];
    send(response, 200, {
      eventId,
      ranked: ranked.map((candidate) => ({
        coachId: candidate.coachId,
        name: board.coachNames?.[candidate.coachId] ?? candidate.coachId,
        total: candidate.scores.total,
        explanation: candidate.explanation,
      })),
      eligible: eligiblePeople({
        ctx,
        info,
        board,
        exclude: (proposal?.slots ?? []).map((slot) => slot.coachId).filter(Boolean),
      }),
    });
    return;
  }

  if (request.method === "GET" && action === "notices") {
    const month = monthFrom(url.searchParams.get("month"), response);
    if (!month) return;
    const coachId = access.role === ADMIN ? (url.searchParams.get("coachId") ?? "") : access.recordId;
    if (!coachId) {
      send(response, 400, { error: "coach_required" });
      return;
    }
    const board = await readBoard(month);
    if (!board) {
      send(response, 404, { error: "no_board" });
      return;
    }
    send(response, 200, { coachId, notices: assignmentNotice({ board, coachId }) });
    return;
  }

  if (request.method !== "POST") {
    send(response, 404, { error: "not_found" });
    return;
  }

  let body;
  try {
    body = await readBody(request);
  } catch (error) {
    send(response, error.status ?? 400, { error: error.message === "body_too_large" ? "body_too_large" : "bad_body" });
    return;
  }
  const month = monthFrom(body.month, response);
  if (!month) return;

  if (action === "availability") {
    const coachId = access.role === ADMIN ? String(body.coachId ?? access.recordId) : access.recordId;
    if (!coachId) {
      send(response, 400, { error: "coach_required" });
      return;
    }
    if (!Array.isArray(body.availability)) {
      send(response, 400, { error: "availability_must_be_a_list" });
      return;
    }
    const inputs = mergeInputs(await readInputs(month), { availability: { [coachId]: body.availability } });
    await saveInputs(month, inputs);
    send(response, 200, { ok: true, coachId, weekends: body.availability.length });
    return;
  }

  if (access.role !== ADMIN) {
    send(response, 403, { error: "not_admin" });
    return;
  }

  if (action === "inputs") {
    const inputs = mergeInputs(await readInputs(month), {
      events: body.events && typeof body.events === "object" ? body.events : {},
      coaches: body.coaches && typeof body.coaches === "object" ? body.coaches : {},
    });
    await saveInputs(month, inputs);
    send(response, 200, { ok: true, inputs });
    return;
  }

  if (action === "run") {
    const imported = await readImport(month);
    if (!imported || !Array.isArray(imported.events)) {
      send(response, 409, { error: "no_import", message: `Run \`npm run sync:allocation -- ${month}\` first.` });
      return;
    }
    const blocking = (imported.issues ?? []).filter((issue) => issue.blocking);
    if (blocking.length) {
      send(response, 409, {
        error: "blocked",
        message: `${blocking.length} event(s) still need a value only a person can give.`,
        issues: blocking,
      });
      return;
    }

    const inputs = (await readInputs(month)) ?? emptyInputs();
    const events = applyEventOverrides(imported.events, inputs.events);
    const { coaches, stageNotes } = buildCoaches({
      staff: snapshot.staff ?? [],
      assignments: snapshot.assignments ?? [],
      inputs,
    });
    const runDate = String(body.runDate ?? firstMondayOf(monthBefore(month)));
    const previous = await readBoard(month);
    const result = await runMonth({ month, runDate, events, coaches, llm: geminiFromEnv() });
    const { decisions, kept, reset } = carryApprovals(previous, result);
    const now = new Date().toISOString();
    const board = withAudit(
      {
        month,
        runDate,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
        inputsHash: inputsHash({ month, runDate, events, coaches }),
        ...result,
        events,
        coachNames: Object.fromEntries(
          coaches.map((coach) => [
            coach.profile.id,
            coach.profile.zoho.preferredName || coach.profile.zoho.displayName || coach.profile.id,
          ]),
        ),
        stageNotes,
        decisions,
        audit: previous?.audit ?? [],
      },
      auditEntry({
        actor: body.actor ?? access.recordId,
        action: "run",
        detail: `Ran ${events.length} event(s) with ${coaches.length} coaChes${geminiConfigured() ? "" : " and no Gemini"}${kept.length ? `; kept ${kept.length} approval(s)` : ""}${reset.length ? `; reset ${reset.length} approval(s) whose staffing changed` : ""}.`,
      }),
    );
    await saveBoard(month, board);
    send(response, 200, board);
    return;
  }

  if (action === "approve-all") {
    const board = await readBoard(month);
    if (!board) {
      send(response, 404, { error: "no_board" });
      return;
    }
    const { board: next, approved, skipped } = approveAllClean({
      board,
      actor: access.recordId,
      reason: String(body.reason ?? ""),
    });
    await saveBoard(month, next);
    send(response, 200, { board: next, approved, skipped });
    return;
  }

  if (action === "override" || action === "tie") {
    const board = await readBoard(month);
    if (!board) {
      send(response, 404, { error: "no_board" });
      return;
    }
    const inputs = (await readInputs(month)) ?? emptyInputs();
    try {
      let next;
      let extra = {};
      if (action === "tie") {
        next = pickTie({
          board,
          actor: access.recordId,
          tieIndex: Number(body.tieIndex),
          option: Number(body.option),
          reason: String(body.reason ?? ""),
        }).board;
      } else {
        const context = boardContext({ board, staff: snapshot.staff ?? [], assignments: snapshot.assignments ?? [], inputs });
        const result = overrideSlot({
          board,
          ctx: context.ctx,
          actor: access.recordId,
          eventId: String(body.eventId ?? ""),
          slotIndex: Number(body.slotIndex),
          coachId: body.coachId == null || body.coachId === "" ? null : String(body.coachId),
          reason: String(body.reason ?? ""),
        });
        next = result.board;
        extra = { broke: result.broke };
      }
      await saveBoard(month, next);
      send(response, 200, { board: next, ...extra });
    } catch (error) {
      send(response, error.status ?? 400, { error: error.message });
    }
    return;
  }

  if (action === "approve" || action === "reopen") {
    const eventId = String(body.eventId ?? "");
    const board = await readBoard(month);
    if (!board) {
      send(response, 404, { error: "no_board" });
      return;
    }
    if (!board.proposals.some((proposal) => proposal.eventId === eventId)) {
      send(response, 404, { error: "unknown_event" });
      return;
    }
    const decision = decisionFor(board, eventId);
    const wants = action === "approve" ? "approved" : "proposed";
    if (decision.status === wants) {
      send(response, 409, { error: "already_" + wants });
      return;
    }
    const now = new Date().toISOString();
    const next = withAudit(
      {
        ...board,
        decisions: {
          ...board.decisions,
          [eventId]: {
            status: wants,
            ...(wants === "approved" ? { approvedBy: access.recordId, approvedAt: now } : { reopenedBy: access.recordId, reopenedAt: now }),
          },
        },
      },
      auditEntry({
        actor: access.recordId,
        action: wants === "approved" ? "approve" : "reopen",
        eventId,
        detail: wants === "approved" ? "Approved for this month." : "Moved back to proposed.",
        reason: String(body.reason ?? ""),
        before: decision.status,
        after: wants,
      }),
    );
    await saveBoard(month, next);
    send(response, 200, next);
    return;
  }

  send(response, 404, { error: "not_found" });
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);

  if (request.method === "OPTIONS") {
    response.writeHead(204, {
      ...(ORIGIN ? { "Access-Control-Allow-Origin": ORIGIN, Vary: "Origin" } : {}),
      "Access-Control-Allow-Headers": "content-type",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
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
    const token = url.searchParams.get("token") ?? "";
    // The demo link answers from its own synthetic snapshot, never from data/.
    const demo = isDemoToken(token);
    const [tokens, stored] = await Promise.all([readJson("access-tokens.json"), readJson("coach-profiles.json")]);
    const snapshot = demo ? demoSnapshot() : stored;
    if (!snapshot || (!demo && !tokens)) {
      send(response, 503, { error: "no_snapshot", message: "Run `npm run sync:zoho` on the server first." });
      return;
    }

    const access = demo ? { recordId: DEMO_RECORD_ID, role: ADMIN } : accessForToken(tokens, token);
    if (!access) {
      send(response, 401, { error: "invalid_token" });
      return;
    }

    if (url.pathname === "/api/session") {
      const [eventsByName, packFile] = await Promise.all([readAllocationEvents(), readJson("packs.json")]);
      const payload = profilePayload(snapshot, access.recordId, access.role, eventsByName, packFile?.packs ?? {});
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
      const [eventsByName, packFile] = await Promise.all([readAllocationEvents(), readJson("packs.json")]);
      const payload = profilePayload(snapshot, recordId, access.role, eventsByName, packFile?.packs ?? {});
      if (!payload) {
        send(response, 404, { error: "not_found" });
        return;
      }
      send(response, 200, payload);
      return;
    }

    if (url.pathname.startsWith(ALLOCATION_BASE)) {
      await handleAllocation(url, request, response, access, snapshot);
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
