/**
 * Zoho staff rows → `AllocationCoach[]`, which is what the engine reads.
 *
 * Two things matter here. First, the training stage: Zoho records milestones
 * (`Cohort_Hackathon`, `Paired_Hackathon`, `Debut_Hackathon`, `First_Solo`), but
 * they are not always kept up to date, so the derived stage is a starting guess
 * that an admin can correct — and the correction wins. Each coach reports where
 * its stage came from, so a disagreement is visible instead of silent.
 *
 * Second, everything the engine never reads is left out. This builds the profile
 * fields `packages/matching` actually consumes, not a full Coach Quest profile:
 * art, Calendly, staffing history and achievements live in the profile pipeline,
 * and nothing here should look like an authority on them.
 */
const STAGE_MILESTONES = [
  ["first_solo", "First_Solo"],
  ["debut", "Debut_Hackathon"],
  ["paired", "Paired_Hackathon"],
  ["cohort", "Cohort_Hackathon"],
];

function str(value) {
  return typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "";
}

/** A milestone is a lookup, so an empty `{}` means "not set". */
function milestoneSet(value) {
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (value && typeof value === "object") return Object.keys(value).length > 0;
  return false;
}

/** The furthest training milestone Zoho has, or "none". */
export function deriveTrainingStage(staffRow) {
  for (const [stage, field] of STAGE_MILESTONES) {
    if (milestoneSet(staffRow?.[field])) return stage;
  }
  return "none";
}

/** Zoho answers `"true"`/`"false"` as strings, and sometimes as booleans. */
function bool(value, fallback) {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return fallback;
}

function numberOr(value, fallback) {
  const raw = str(value).replace(/[, ]/g, "");
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * The stage the board uses, and where it came from. `disagrees` is true when an
 * admin corrected a stage that Zoho still reports differently — the Prepare
 * screen shows those, because a stale Zoho record is the common case.
 */
export function resolveStage(staffRow, adminInput) {
  const derived = deriveTrainingStage(staffRow);
  const recorded = adminInput?.completedTrainingStage;
  if (!recorded) return { stage: derived, source: "zoho", derived, disagrees: false, confirmedAt: null };
  return {
    stage: recorded,
    source: "admin",
    derived,
    disagrees: recorded !== derived,
    confirmedAt: adminInput?.updatedAt ?? null,
  };
}

/**
 * @param {object} args
 * @param {object[]} args.staff          `Staff_Report` rows (coaChes and Event Staff)
 * @param {object[]} args.assignments    `All_Member_Event_Assignments` rows
 * @param {object}   args.inputs         the board's `inputs.json`
 * @returns {{ coaches: object[], stageNotes: object[] }}
 */
export function buildCoaches({ staff = [], assignments = [], inputs = {} }) {
  const assignmentsByStaff = new Map();
  for (const row of assignments) {
    const id = str(row?.Staff?.ID);
    if (!id) continue;
    const list = assignmentsByStaff.get(id);
    if (list) list.push(row);
    else assignmentsByStaff.set(id, [row]);
  }

  const coachInputs = inputs.coaches ?? {};
  const availability = inputs.availability ?? {};
  const stageNotes = [];

  const coaches = staff.map((row) => {
    const id = str(row.ID);
    const admin = coachInputs[id] ?? {};
    const history = assignmentsByStaff.get(id) ?? [];
    const resolved = resolveStage(row, admin);
    if (resolved.disagrees) {
      stageNotes.push({
        coachId: id,
        name: str(row.Preferred_Name) || str(row.Display_Name),
        derived: resolved.derived,
        recorded: resolved.stage,
        confirmedAt: resolved.confirmedAt,
      });
    }

    return {
      profile: {
        id,
        zoho: {
          recordId: id,
          displayName: str(row.Display_Name),
          firstName: str(row.First_Name),
          lastName: str(row.Last_Name),
          preferredName: str(row.Preferred_Name),
          staffType: str(row.Type),
          league: str(row.League),
          active: bool(row.Active, true),
          age: null,
          location: {
            city: str(row.Address_City),
            region: str(row.Address_Region),
            country: str(row.Address_Country_Code),
          },
          preferredAirport: str(row.Preferred_Airport),
          startingLocation: str(row.Travel_Starting_Location),
          calendlySlug: str(row.Calendly_Slug),
          firstEvent: "",
          metrics: {
            assignments: numberOr(row.Number_of_Assignments, history.length),
            lastAssignmentDate: str(row.Date_of_Last_Assignment) || null,
            monthsSinceLastAssignment:
              str(row.Months_Since_Last_Assignment) === ""
                ? null
                : numberOr(row.Months_Since_Last_Assignment, null),
          },
          staffingHistory: [],
          art: { cartoon: null, reference: null },
          syncedAt: str(row.Modified_Time) || new Date().toISOString(),
        },
        app: {
          // Skills live in the panel inputs until `apps/api` owns profile edits.
          skills: Array.isArray(admin.skills) ? admin.skills : [],
          customSkills: [],
          eventPreferences: [],
          hasDriversLicense: bool(admin.hasDriversLicense, null),
          trainingProgress: null,
          workshopTrained: bool(admin.workshopTrained, null),
          coachOnCallTrained: bool(admin.coachOnCallTrained, null),
          availability: availability[id] ?? [],
          photo: null,
          // Gamification state is not recorded in Zoho: until it moves
          // server-side, a coach with no entry starts rested and at zero XP,
          // which costs them the stamina penalty and the experience tie-break
          // and nothing else.
          experience: numberOr(admin.experience, 0),
          stamina: numberOr(admin.stamina, 100),
          achievements: [],
          updatedAt: str(admin.updatedAt) || "",
        },
      },
      allocation: {
        completedTrainingStage: resolved.stage,
        canTrain: admin.canTrain === true,
        wantsToTrain: admin.wantsToTrain === true,
        languages: Array.isArray(admin.languages) ? admin.languages : [],
        requestedEventIds: Array.isArray(admin.requestedEventIds) ? admin.requestedEventIds : [],
      },
      /** Not read by the engine; the Prepare screen shows it. */
      stageSource: resolved.source,
    };
  });

  return { coaches, stageNotes };
}
