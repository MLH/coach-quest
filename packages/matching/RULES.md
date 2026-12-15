# Coach Quest Allocation Rules

Source of truth for the `@coach-quest/matching` engine. Each rule is tagged:

- **HARD**: deterministic filter. A coaCh who fails it is not proposed. Gemini can never override it; an **admin** can (the override is recorded).
- **SCORE**: raises or lowers a candidate's score.
- **SOLVER**: governs how the monthly assignment is chosen.
- **FLAG**: allowed, but surfaced to the admin.
- **ADMIN**: the engine suggests; a human decides.

Status: ✅ = confirmed in interview (2026-12-15). 🟡 = **PROPOSED DEFAULT**, not yet confirmed; needs approval.

---

## 0. Scope and cadence

| # | Rule | Tag | Status |
|---|---|---|---|
| 0.1 | Engine allocates **member events** (weekend hackathons) only. "Other" assignments (1-day, weekday, internal/professional) are out of scope and handled manually. | SCOPE | ✅ |
| 0.2 | Allocation runs ~1 month ahead: the first Monday of month M allocates month M+1. Input = target month + run date. | SOLVER | ✅ |
| 0.3 | Goal: staff **every** event. The engine only proposes; admins (after checking with HCMs) approve or override anything. | ADMIN | ✅ |
| 0.4 | Staff types follow Zoho: **coaCh** and **Event Staff** (full-time staff). coaChes come first; Event Staff are used when support is needed or when they requested the event. | SOLVER | ✅ |

## 1. Availability, travel and dates

| # | Rule | Tag | Status |
|---|---|---|---|
| 1.1 | Availability comes from the coaCh's weekly submission (`AvailabilitySubmission.days`: fri/sat/sun/mon). Fri+Sat+Sun = **3-day**; Sat+Sun = **2-day**. | HARD | ✅ |
| 1.2 | Availability must cover every event day. A Sat–Sun-only coaCh can **never** take a Fri–Sun event. | HARD | ✅ |
| 1.3 | A 3-day coaCh may take a 2-day event, but 3-day coaChes go to 3-day events first (see 5.2). | SOLVER | ✅ |
| 1.4 | Travel days are assumed and are not part of availability: Thursday for 3-day events, Friday for 2-day events. coaChes can leave any time on their travel day. | HARD (assumed) | ✅ |
| 1.5 | Organizers always arrive on the event start day. coaChes should arrive around the **organizer arrival time**, counting airport-to-venue ground travel. A harder arrival (early start, long travel) lowers the score; it never excludes. | SCORE | ✅ |
| 1.6 | Departing flights after 5 PM local on the travel day are preferred (work/school) but not required. | SCORE | ✅ |
| 1.7 | Return flights depart **4–5 h after the closing ceremony** (cleanup, dropping event boxes at FedEx). | SCORE | ✅ |
| 1.8 | coaChes submit "home by" with each weekend (`homeBy`: a set time, or flexible). If the earliest valid return gets them home after a set time, **flag** `return_after_deadline`; don't exclude. | FLAG | ✅ |
| 1.9 | No submission or `homeBy.mode = "flexible"` means flexible. When nothing was submitted, flag `deadline_missing_assumed_flexible` (the UI tells the coaCh). | FLAG | ✅ |
| 1.11 | Ticking **Monday** means a Monday flight home is acceptable: no `return_after_deadline` flag for a Monday return, unless a set `homeBy` time is still missed. Monday doesn't change 2-day/3-day eligibility. | FLAG | ✅ |
| 1.10 | Flight durations, departure options and ground-transfer times are **mocked** for the MVP. | DATA | ✅ |

## 2. Training pipeline

| # | Rule | Tag | Status |
|---|---|---|---|
| 2.1 | New coaChes go strictly in order: **Cohort → Paired → Debut → First Solo**. Nobody staffs alone before First Solo. Applies to coaChes and Event Staff. | HARD | ✅ |
| 2.2 | Train people as fast as possible: more than one stage per month is ideal (e.g. cohort then paired). | SOLVER | ✅ |
| 2.3 | Avoid consecutive weekends between stages (and in general, see 4.2); allow them if availability leaves no other option. | SCORE | ✅ |
| 2.4 | **Cohort** happens at a Sat–Sun hackathon, with Friday as the training day, so trainees need Fri–Sun (`3-day`) availability. It is led by Event Staff, no senior coaCh is needed, and it takes at most **3 trainees**. | HARD | ✅ |
| 2.5 | Cohort host event size: ideally 150–450 attendees; hard limit 600. | SCORE / HARD | ✅ |
| 2.6 | **Paired** (senior leads ceremonies and workshops) and **Debut** (trainee leads, senior shadows) events: ideally 150–450 attendees. | SCORE | ✅ |
| 2.6a | Hard limit for paired/debut events: 600 (same as cohort). | HARD | ✅ |
| 2.7 | Paired and Debut events default to a **senior coaCh** as trainer. Event Staff can occasionally lead; they appear as lower-ranked suggestions. | SOLVER | ✅ |
| 2.8 | Only coaChes the admin marked `canTrain` are suggested as trainers; `wantsToTrain` ranks them higher. The **admin determines the pairs**; the engine suggests. | ADMIN | ✅ |
| 2.9 | The admin determines which events are training events; the engine suggests candidate events. | ADMIN | ✅ |
| 2.10 | Workshop training must be done before a coaCh's **Debut**. They can be allocated before finishing, flagged until done. | FLAG | ✅ |
| 2.11 | **First Solo**: ideally ~500 attendees; hard limit 650, score penalty from 600 to 650. | SCORE / HARD | ✅ |
| 2.12 | Everyone on a training event counts as staff. **Paired and Debut:** trainee + senior trainer both count. **Cohort:** the trainees (coaChes or Event Staff who need training) count. The Event Staff lead counts too. | HARD | ✅ |
| 2.14 | If Zoho's staff count for a designated training event doesn't match the training roles (e.g. Zoho says 1 but the event is paired = 2), the engine staffs the training roles and flags the mismatch. | FLAG | ✅ |
| 2.13 | Paired and Debut may fall in the same month as each other, as long as they're on non-consecutive weekends where possible. | SOLVER | ✅ |

## 3. Qualifications and preferences

| # | Rule | Tag | Status |
|---|---|---|---|
| 3.1 | Driver's licences aren't recorded, so driving **never rules anyone out**. | — | ✅ (replaces the licence requirement) |
| 3.2 | Driving-required events get flag `no_driver` ("confirm who will drive") unless someone assigned has a licence on record. | FLAG | ✅ |
| 3.3 | Age: ignored for now. | — | ✅ |
| 3.4 | Language match is a **boost** only (e.g. French in Quebec/Montreal). Spain-based events get a stronger Spanish boost. | SCORE | ✅ |
| 3.5 | Hardware expertise request → boost for coaChes whose `skills` include `"hardware"`. | SCORE | ✅ |
| 3.6 | `staffPreference` request → boost; not every request can be honored. | SCORE | ✅ |
| 3.7 | coaCh-on-call trained → boost. | SCORE | ✅ |
| 3.8 | 10+ events completed = a "confident" coaCh (the UI's "Senior" class label uses the same threshold, as display only). That alone doesn't make them a trainer (see 2.8). | — | ✅ |

## 4. Workload and fairness

| # | Rule | Tag | Status |
|---|---|---|---|
| 4.1 | At most one event per person per weekend (no double-booking). | HARD | ✅ |
| 4.2 | Consecutive weekends are penalized, not blocked. | SCORE | ✅ |
| 4.3 | **Soft cap: 2 events per month for coaChes.** Admins can make exceptions based on event needs and coaCh willingness. | SOLVER / ADMIN | ✅ |
| 4.3a | The engine never proposes a 3rd event itself. If an event would otherwise go unstaffed, a capped coaCh appears as an *alternative* with flag `over_monthly_cap`. The cap doesn't apply to Event Staff, and training events count toward it. | FLAG | ✅ |
| 4.4 | Stamina lowers the score as it drops; it never excludes. | SCORE | ✅ |
| 4.5 | Fairness: the longer since `lastAllocationDate`, the bigger the boost. "Inactive" is **not** a hard filter based on that date (it would lock out exactly the people rotation is meant to help). | SCORE | ✅ |
| 4.6 | Only an explicit opt-out (`active: false`) excludes someone. | HARD | ✅ |

## 5. Priority, solver and 2-staff events

| # | Rule | Tag | Status |
|---|---|---|---|
| 5.1 | League priority 1–5 (1 = highest, from Zoho) sets the fill order: P1 is guaranteed a 3-day coaCh first; P3–P5 are filled after P1 and P2. | SOLVER | ✅ |
| 5.2 | When a person could fill two events, the **higher-priority event wins**, even if that sends a 3-day coaCh to a P1 2-day event over a P4 3-day event. | SOLVER | ✅ |
| 5.3 | Ties at the same priority go to the admin with **2 proposed solutions**. | ADMIN | ✅ |
| 5.4 | Admins can override anything, including HARD rules; the engine records what was overridden. | ADMIN | ✅ (written reason optional) |
| 5.5 | Training vs coverage: if a senior trainer is needed both for a training event and for a P1/P2 event, **training keeps the senior**; the other event is flagged `training_conflict`. | SOLVER | ✅ |
| 5.6 | **750+ attendees → 2 staff.** The engine **trusts Zoho's staff count** (`staffRequired`); it doesn't recalculate it from attendees. | SOLVER | ✅ |
| 5.6a | For 2-staff events, prefer **one confident coaCh (10+ events) + one newer coaCh**. Two confident is allowed. **Event Staff can fill a spot.** | SOLVER | ✅ |
| 5.7 | If only one of two spots can be filled, assign one and flag `understaffed`. | FLAG | ✅ |
| 5.8 | No boost for pairs flying from the same or nearby airports (most coaChes fly in from different cities). | — | ✅ |
| 5.10 | **Every 2-person event marks one person as lead.** **Paired:** the senior trainer leads. **Debut:** the trainee leads, always. Non-training 2-staff events: the person with the **most completed events in Zoho** (ties broken by XP). Admins can override the lead. | SOLVER / ADMIN | ✅ |
| 5.11 | **Every 2-person assignment includes a confirmation note** for both people: who their partner is, who leads and why (paired / debut / most experienced), and a reminder to **agree on and book the same hotel**. | OUTPUT | ✅ |
| 5.9 | Every event keeps ranked alternatives plus the reason for every choice, for admin review. | ADMIN | ✅ |

## 6. Scoring and Gemini

| # | Rule | Tag | Status |
|---|---|---|---|
| 6.1 | Gemini handles soft judgements, ranks **eligible** candidates, and writes plain-language explanations. It never sees or changes HARD results. | — | ✅ |
| 6.2 | Gemini config comes from env vars: `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_BASE_URL`. | — | ✅ |
| 6.3 | A deterministic score (allocation, travel, eligibility) drives the solver. Gemini re-ranks each event's top candidates and can adjust a score by at most ±0.15. | SOLVER | ✅ |
| 6.4 | Default weights: allocation 0.30, travel 0.35, eligibility 0.35. Admins can configure them. | SCORE | ✅ |
| 6.5 | If Gemini fails or times out, fall back to the deterministic ranking and flag `llm_unavailable`. | FLAG | ✅ |

## Flags the engine emits

`deadline_missing_assumed_flexible`, `return_after_deadline`, `over_monthly_cap`, `workshop_training_pending`, `consecutive_weekend`, `no_driver`, `understaffed`, `unstaffed`, `tie_needs_admin`, `training_conflict`, `admin_override`, `llm_unavailable`.

## Implementation assumptions (to confirm)

Choices made while building the engine that the interview didn't cover. Each is one setting or line to change.

1. ✅ **Training stage not recorded:** anyone with completed events in Zoho is treated as fully trained; anyone with none needs training first (confirmed).
2. ✅ **Driver's licence:** replaced by rule 3.1/3.2 (flag, not a filter).
3. ✅ **"Home by" day:** the time applies on Sunday, or on Monday if the coaCh ticked Monday. (confirmed)
4. **Score sizes:**
   - language +0.10 (Spanish in Spain +0.20), hardware +0.10, organizer request +0.15, asked for the event +0.10, coaCh-on-call +0.05, wants to train +0.10 (trainers only)
   - back-to-back weekend −0.10
   - Event Staff ×0.85 unless they asked for the event
   - pairing a confident coaCh with a newer one +0.10
5. ✅ **Arrival timing:** full marks if the coaCh can leave after 5 PM on the travel day and still reach the venue (ground transfer + 30 min buffer) by the organizer arrival time; sliding down to half marks for a 6 AM departure; low if they'd need to leave the day before the travel day. (confirmed)
6. ✅ **Member events that aren't Fri–Sun or Sat–Sun** are flagged for manual allocation. (confirmed)
7. **Training suggestions:** up to 2 per trainee, preferring 150–450-attendee events and easier travel.
8. **Solo events** don't mark a lead (the lead rule applies to 2-person events).
9. **Travel data is mocked:** flight time comes from the distance between airports, with a 45-minute ground transfer. Airports not in the table get a neutral travel score.

## Open questions

1. Is `trainingProgress` (0–100) replaced by `completedTrainingStage`, or does it mean something else? (for Ro)
2. **Hardware requests** (3.5): hardware is "imperative" for events that ask for it. Choose between (a) strictly required, (b) required whenever possible, with a flag when no hardware coaCh is available (recommended), or (c) a much bigger boost. Until decided: +0.10 boost.
3. Assumptions 4 (other boost sizes), 7, 8 and 9 above are not yet confirmed.

Resolved: Gemini 4 Carbon uses the Gemini Interactions API (see `src/llm/client.ts`).
