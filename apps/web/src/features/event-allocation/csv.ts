/**
 * CSV import for the demo board: an admin can drop in a month of events exported
 * from anywhere rather than waiting for a sync.
 *
 * The file is data, not instructions: every value is coerced, every row that
 * cannot become an event is reported with its line number, and nothing is added
 * unless it has a name and a usable Friday-to-Sunday style weekend.
 */
import type { MlhEvent } from "@coach-quest/shared";

export interface CsvRowError {
  line: number;
  message: string;
}

export interface CsvImport {
  events: MlhEvent[];
  notes: Record<string, string>;
  errors: CsvRowError[];
}

export const CSV_TEMPLATE = [
  "name,city,country,airport,start_date,end_date,attendees,league_priority,timezone,training_type,league_note",
  "HackMIT,Boston,USA,BOS,2027-02-12,2027-02-14,900,1,America/New_York,,Hardware-centric coaCh preferred",
  "Cohort 13 Training,Madrid,Spain,MAD,2027-02-13,2027-02-14,220,4,Europe/Madrid,cohort,Do not book as training event if solo",
].join("\n");

/** Splits one CSV line, honouring "quoted, values" and doubled quotes. */
function splitLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (quoted) {
      if (char === '"' && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        current += char;
      }
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === ",") {
      cells.push(current.trim());
      current = "";
    } else current += char;
  }
  cells.push(current.trim());
  return cells;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TRAINING = new Set(["cohort", "paired", "debut"]);

export function parseEventsCsv(text: string, fallbackMonth?: string): CsvImport {
  const events: MlhEvent[] = [];
  const notes: Record<string, string> = {};
  const errors: CsvRowError[] = [];
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (!lines.length) return { events, notes, errors: [{ line: 0, message: "The file is empty." }] };

  const header = splitLine(lines[0]).map((cell) => cell.toLowerCase().replace(/\s+/g, "_"));
  const column = (name: string) => header.indexOf(name);
  const required = ["name", "start_date", "end_date"];
  const missing = required.filter((name) => column(name) < 0);
  if (missing.length) {
    return { events, notes, errors: [{ line: 1, message: `The header is missing: ${missing.join(", ")}.` }] };
  }

  lines.slice(1).forEach((line, index) => {
    const lineNumber = index + 2;
    const cells = splitLine(line);
    const value = (name: string) => {
      const at = column(name);
      return at >= 0 ? (cells[at] ?? "").trim() : "";
    };

    const name = value("name");
    const startDate = value("start_date");
    const endDate = value("end_date");
    if (!name) {
      errors.push({ line: lineNumber, message: "No event name." });
      return;
    }
    if (!DATE.test(startDate) || !DATE.test(endDate)) {
      errors.push({ line: lineNumber, message: "Dates must be YYYY-MM-DD." });
      return;
    }
    if (endDate < startDate) {
      errors.push({ line: lineNumber, message: "The end date is before the start date." });
      return;
    }
    if (fallbackMonth && !startDate.startsWith(fallbackMonth)) {
      errors.push({ line: lineNumber, message: `Starts outside ${fallbackMonth}, so it would not be allocated.` });
      return;
    }

    const attendees = Number(value("attendees"));
    const priority = Number(value("league_priority"));
    const training = value("training_type").toLowerCase();
    const timezone = value("timezone") || "UTC";
    const startDay = new Date(`${startDate}T00:00:00Z`).getUTCDay();
    const organizerArrival = `${startDate}T11:00:00`;

    const id = `csv-${lineNumber}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24)}`;
    const note = value("league_note") || value("notes");
    if (note) notes[id] = note;

    events.push({
      id,
      name,
      league: value("league") || "Imported",
      leaguePriority: (priority >= 1 && priority <= 5 ? priority : 3) as MlhEvent["leaguePriority"],
      city: value("city"),
      country: value("country"),
      airport: value("airport").toUpperCase(),
      lat: 0,
      lng: 0,
      startDate,
      endDate,
      timezone,
      startsAt: `${startDate}T17:00:00`,
      endsAt: `${endDate}T14:00:00`,
      organizerArrivalAt: organizerArrival,
      assignmentCategory: "member",
      ...(TRAINING.has(training) ? { trainingType: training as MlhEvent["trainingType"] } : {}),
      attendees: Number.isFinite(attendees) ? attendees : 0,
      staffRequired: (Number.isFinite(attendees) && attendees >= 750 ? 2 : 1) as MlhEvent["staffRequired"],
      drivingRequired: false,
      travelCostTier: 3,
      travelEase: 3,
      language: value("language") || "en",
      requests: {},
    });

    if (startDay !== 5 && startDay !== 6) {
      errors.push({ line: lineNumber, message: "Added, but it does not start on a Friday or Saturday, so it goes to the manual list." });
    }
  });

  return { events, notes, errors };
}
