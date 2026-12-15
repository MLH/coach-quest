# User Workflow Settings: items for Ro's review

The end-to-end user workflow is in [`user-workflow.md`](user-workflow.md).

Everything from the matching work that touches the UI, the user workflow or the shared contract. Full rule set: [`../matching/RULES.md`](../matching/RULES.md).

Status: ⬜ = awaiting Ro's review.

## 1. Shared contract changes (`packages/shared`)

These only add things; `coach-profile.ts` and `gamification.ts` are **not edited**, so nothing conflicts with PR #2. Availability and "home by" use Ro's `AvailabilitySubmission` / `HomeBy` from PR #2 as they are.

| ⬜ | Where | Change | Why |
|---|---|---|---|
| ⬜ | new `allocation.ts` | `CoachAllocationProfile`: `completedTrainingStage` (`none → cohort → paired → debut → first_solo`), `canTrain` (admin-set), `wantsToTrain`, `languages`, `requestedEventIds`. `null` = not recorded, matching `coach-profile.ts` | Training stages, trainer suggestions, language boost, Event Staff requests |
| ⬜ | new `allocation.ts` | `AllocationCoach = { profile: CoachProfile; allocation: CoachAllocationProfile }` | Engine input; built on Ro's profile |
| ⬜ | new `allocation.ts` | `AllocationStaffType` (`coach` / `event_staff`), normalized from `zoho.staffType` | coaChes are prioritized over Event Staff |
| ⬜ | new `allocation.ts` | `AllocationRunResult`, `EventProposal`, `SlotProposal`, `CandidateScore`, `TieDecision`, `TrainingSuggestion`, `AllocationFlag` | Engine output the admin board renders |
| ⬜ | `types.ts` `MlhEvent` | `timezone`, `startsAt`, `endsAt`, `organizerArrivalAt` | Arrival and return-flight scoring |
| ⬜ | `types.ts` `MlhEvent` | `assignmentCategory: "member" \| "other"`, `trainingType?` | Engine only allocates member events; admin designates training events |
| ⬜ | `index.ts` | `export * from "./allocation"` | |

Questions for Ro:
- Should `CoachAllocationProfile` eventually fold into `CoachAppState`? (Kept separate to avoid conflicting with PR #2.)
- What exact `zoho.staffType` strings mean "coaCh" and "Event Staff"?
- The legacy `Coach` / `Availability` types and `mockCoaches` are no longer used by matching. Keep them or remove them?

## 1b. Conflicts and notes

| ⬜ | Item |
|---|---|
| ⬜ | **"Senior" label:** `coachClass()` labels 10+ events "Senior". Per the business rules, 10+ events only makes a coaCh *confident*; trainers are chosen by the admin (`canTrain`). Fine as a display label, but the card shouldn't suggest that "Senior" means trainer. |
| ⬜ | **Monday availability:** the engine reads a ticked Monday as "a Monday flight home is OK" (RULES.md 1.11, pending confirmation). It doesn't affect 2-day/3-day eligibility. |
| ⬜ | **Availability shape:** Fri+Sat+Sun = 3-day; Sat+Sun = 2-day. Other combinations (e.g. Fri+Sat only) aren't eligible for weekend member events. Should the form discourage them? |

## 2. coaCh-facing workflow

| ⬜ | Item |
|---|---|
| ⬜ | Availability form collects `homeBy` for each weekend (already in PR #2). |
| ⬜ | If a coaCh doesn't submit, tell them **flexibility will be assumed**. The engine emits flag `deadline_missing_assumed_flexible`. |
| ⬜ | Availability form collects **languages** (on the profile) and lets Event Staff request specific events. |
| ⬜ | Show training stage progress: Cohort → Paired → Debut → First Solo. |
| ⬜ | Remind the coaCh that **workshop training must be done before their Debut** (flag `workshop_training_pending`). |

## 3. Admin workflow

| ⬜ | Item |
|---|---|
| ⬜ | Run allocation for a **target month** (on the first Monday of month M, for month M+1). |
| ⬜ | Allocation board: for each event slot, show the proposed person, score breakdown, Gemini explanation and **ranked alternatives**. |
| ⬜ | **Ties** at the same priority: show the **2 proposed solutions** side by side; the admin picks one. |
| ⬜ | **Training suggestions**: the engine suggests training events and trainer–trainee pairs; the admin decides. |
| ⬜ | Admin settings: mark coaChes `canTrain`; designate an event's `trainingType`. |
| ⬜ | **Overrides**: the admin can override anything, including hard rules and the **soft cap of 2 events per coaCh per month**. Overrides are recorded (`admin_override`, `over_monthly_cap`), with an **optional** written reason. |
| ⬜ | **Lead marker:** every 2-person event marks one person as lead (senior on paired, **trainee on debut**, most experienced otherwise). The admin can change who is lead. New `SlotProposal.lead` field. |
| ⬜ | Show flags: `return_after_deadline`, `consecutive_weekend`, `no_driver`, `understaffed`, `unstaffed`, `training_conflict`, `llm_unavailable`. |

| ⬜ | **Assignment confirmation notes:** for 2-person events the engine returns `EventProposal.confirmationNote` (partner, who leads and why, "agree on and book the same hotel"). It should reach both coaChes with their allocation notice and tie into the "paired-coach reminders" checklist item. |

## 4. Outside `packages/` (Ro or repo admin)

| ⬜ | Item |
|---|---|
| ⬜ | `MlhEvent.staffRequired` is typed `1 \| 2`, but cohort events can have up to 3 trainees + a lead, all counting as staff. Widen it to `number`? |
| ⬜ | `docs/project-plan.md` says events with 800+ attendees need 2 staff; the confirmed threshold is **750+** (2 coaChes). The shared type comments are updated. |
| ⬜ | Add `/packages/user-workflow-settings/ @rosendopili` to `.github/CODEOWNERS` so this folder requests Ro's review automatically. (Bea isn't editing files outside `packages/`.) |
