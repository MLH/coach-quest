# User workflow: from availability to a staffed event

How a month of allocation is meant to work, end to end. Rules behind each step: [`../matching/RULES.md`](../matching/RULES.md).

## In one line

**coaChes submit availability** > **admin brings in next month's events from Zoho** > **admin marks training events and who can train** > **engine proposes assignments** > **admin reviews flags and ties, then approves or overrides** > **coaChes get their assignment and confirmation note** > **partners confirm with each other and book the same hotel** > **travel approved and booked** > **pre-event call booked** > **event checklist done** > **event staffed** > **completion updates XP and stamina**

## Who's involved

- **coaCh:** a Zoho "Coach". Submits availability, receives assignments, books travel.
- **Event Staff:** full-time MLH staff. Same flow as coaChes; they lead cohort training and fill in when needed.
- **Admin:** MLH staff running allocation. Prepares the month, reviews the engine's proposal, approves or overrides, and checks with HCMs on priorities.
- **Engine:** `packages/matching`. Proposes only; never finalizes anything.

## Timing

Allocation runs about a month ahead: **on the first Monday of month M, admins allocate month M+1** (for example, on the first Monday of January they allocate February). The availability deadline before each run is ❓ not decided yet.

## Step by step

Status: ✅ agreed and built in the engine · 🖥 app screen to build (Ro) · 📋 from the project plan, not yet discussed · ❓ open question

### 1. coaChes submit availability (before the allocation run)

| What happens | Status |
|---|---|
| For each weekend, the coaCh ticks the days they're free: Fri, Sat, Sun, Mon. Fri–Sun = available for 3-day events; Sat–Sun = 2-day events only. | ✅ 🖥 (form exists, #2) |
| For each weekend, they say when they need to be home ("home by" time), or that they're flexible. | ✅ 🖥 |
| If they leave "home by" blank, **tell them flexibility will be assumed**. The engine assumes flexible and flags it for the admin. | ✅ 🖥 |
| Travel days don't need to be ticked: Thursday for 3-day events, Friday for 2-day events. They can leave any time that day; after 5 PM is ideal. | ✅ |
| coaChes keep their profile current: skills, languages, and driver's license if they have one (optional; it only clears the "confirm a driver" flag). Event Staff can also request specific events. | ✅ 🖥 (languages and requests still need fields) |

### 2. Admin prepares the month

| What happens | Status |
|---|---|
| Bring in next month's **member events** (weekend hackathons) from Zoho: dates, start and closing times, organizer arrival time, size, league priority (1–5), staff needed, driving, language, requests. "Other" events (1-day, weekday, internal) stay manual. | ✅ 🖥 (import ❓: Zoho sync or CSV) |
| Mark which events are **training events** (cohort, paired, debut). The engine can suggest suitable ones (ideally 150–450 attendees). | ✅ 🖥 |
| Mark which senior coaChes **can train**. Not everyone with 10+ events is a trainer. | ✅ 🖥 |
| Check opt-outs (inactive in Zoho) and each coaCh's training stage. | ✅ 🖥 |

### 3. Engine proposes assignments

| What happens | Status |
|---|---|
| Rules out anyone who can't do an event: availability, training order, size limits, one event per weekend, opted out. | ✅ |
| Ranks the rest on dates, travel (arrival vs organizer arrival, flight times) and fit (language, hardware, organizer requests, stamina, time since last event). | ✅ |
| Gemini fine-tunes the ranking and writes plain-English reasons. It only nudges scores, never overrides a hard rule, and never sees names or ages. | ✅ (live connection paused: API tier) |
| Fills **training events first**, then everything else by **league priority**, 3-day events before 2-day at equal priority. Soft cap of **2 events per coaCh per month**. coaChes before Event Staff. | ✅ |
| On 2-person events (750+ attendees, or training), marks a **lead**: the senior on paired, the **trainee on their Debut**, otherwise the most experienced. | ✅ |
| Writes a **confirmation note** for 2-person events: who your partner is, who leads, and to book the same hotel. | ✅ |
| Suggests training events and trainer pairings for coaChes still in training (Cohort > Paired > Debut > First Solo). | ✅ |

### 4. Admin reviews and approves

| What happens | Status |
|---|---|
| Allocation board: each event shows the proposed people, lead, score, reasons and ranked alternatives. | ✅ 🖥 |
| Review **flags**: unstaffed or understaffed events, return after "home by", "home by" missing, over the monthly cap, back-to-back weekends, workshop training pending before a Debut, confirm who will drive, training clash, staff-count mismatch with Zoho, Gemini unavailable. | ✅ 🖥 |
| **Ties:** when two equal-priority events want the same person, pick one of the **two options** the engine gives. | ✅ 🖥 |
| Decide on **training suggestions** and trainer pairings. | ✅ 🖥 |
| **Override anything**, including hard rules and the monthly cap, with an optional written reason. Overrides are recorded. | ✅ 🖥 |
| Check priorities with HCMs where needed, then **approve**. Status: proposed > approved. | ✅ 🖥 |

### 5. coaChes get their assignment

| What happens | Status |
|---|---|
| Allocation notice in the app, with the **confirmation note** for 2-person events. | ✅ 🖥 |
| Partners **confirm with each other** who they're staffing with and **agree on the same hotel** before booking. | ✅ |
| Debut coaChes finish **workshop training before their Debut** (flagged until done). | ✅ 🖥 |
| Can a coaCh decline, and what happens then? | ❓ |

### 6. Before the event

| What happens | Status |
|---|---|
| Travel approval, then the coaCh books travel. Return flight 4–5 hours after closing ceremony (cleanup, FedEx drop-off). Status: approved > travel_booked. | ✅ (timing) 📋 🖥 |
| Book the pre-event call (Calendly), target 14 days before the event. Status: call_booked. | 📋 🖥 |
| Event checklist: print the hackathon checklist, shipments, T-shirts, MLHer cartoons, sponsor activations, paired-coaCh reminders. | 📋 🖥 |

### 7. Event and after

| What happens | Status |
|---|---|
| Event-day hub (contacts, tips, shipment status). Status: staffed. | 📋 🖥 |
| Completion and feedback. XP goes up, stamina drains, the training stage advances, and the last-event date updates (which feeds next month's fairness boost). Status: completed. | 📋 🖥 |

## Open questions

1. Availability deadline before each monthly run, and reminders.
2. How events get from Zoho into the app (sync or CSV).
3. What happens when a coaCh declines or drops an assignment (re-run, or admin picks an alternative).
4. Who approves travel, and does it use travel cost tiers?
5. How the training stage, "can train" and languages get recorded (admin screen, Zoho, or the coaCh's profile).
