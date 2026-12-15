# Coach Quest — Project Plan (React + Vite + Node/Express)

## Vision
A gamified hub guiding each Coach from availability → allocation → travel → pre-event call → staffing → completion, plus an admin console that automates allocation.

## Stack
- Frontend: React + Vite + TypeScript, Tailwind (MLH brand tokens), Zustand/React Query, SVG/Canvas world map (Mario World style nodes + paths)
- Backend: Node/Express + TypeScript, Postgres (Prisma), Zod validation, node-cron for reminders
- Auth: MLH SSO / Google OAuth; roles: Coach, Staff Admin
- Integrations: Calendly (link/embed), email/Slack reminders, flight-cost API (Amadeus/Skyscanner; start with manual cost tiers), airport distance (static IATA dataset)
- Hosting: Vercel/Netlify (web), Render/Fly (API + DB)

## Core Data Model
- Coach: age, license, home airport, location, skills[], event_preferences[], calendly_url, training_progress, workshop_trained, coach_on_call, senior (events>=10), last_allocation_date (inactive flag), stamina, xp/level
- Availability: coach, month, weekend date, type (2-day/3-day)
- Event: league, league_priority(1-5), location, airport, start/end, size, staff_required (1 or 2; 800+ => 2), driving_required, travel_cost_tier, language, requests (staff pref, hardware expertise)
- Allocation: coach, event, status (proposed → approved → travel_booked → call_booked → staffed → completed), scores, approvals
- Checklist items (per allocation): travel approval, allocation approval, pre-event call, print hackathon checklist, shipments, T-shirts, MLHer cartoons, sponsor activations, paired-coach reminders
- Badges/Achievements, Notifications

## Allocation Engine (v1, deterministic, explainable)
Final = w1·Allocation + w2·Travel + w3·Eligibility, then weighted by league priority.
1. Hard filters: availability covers event dates (3-day vs 2-day), training/COC requirements, driver's license if driving required, not inactive, no double-booking.
2. Allocation score: date overlap fit (start/end vs availability).
3. Travel score: airport distance/flight cost tier, ease, driving, language match.
4. Eligibility score: experience, senior status, stamina, skill/hardware match, staff preference request.
5. Pairing: events needing 2 staff → pair one senior + one newer coach.
6. Solver: Hungarian algorithm / greedy with swap improvement; admin sees ranked suggestions with score breakdown, approves/overrides.
7. Weights configurable by admin; fairness term to rotate opportunities.

## Gamification
- Stamina bar: drains per staffed event, regenerates over rest weekends (avoids burnout, feeds eligibility).
- Experience meter/XP: +on completion; levels, badges (First Event, Senior, Globe Trotter, Hardware Hero, Pre-Call Pro).
- Trainer-card profile (Pokémon-inspired): avatar, level, stamina/XP bars, badges, skills, home airport, event history.
- World map: continents as Mario-style world; events as level nodes (locked/available/assigned/cleared); Coach's path animates as events complete; checklist = "level tasks".
- Palette: Navy #102f4c bg, Red #e73427 CTA, Blue #1d539f, Yellow #f8b92a XP/stars, Green #3aba96 success, Orange warnings, Purple badges, greys for UI.

## Coach Experience
Monthly availability form → "Quest log" dashboard → allocation notice → guided checklist (book travel, Calendly pre-call, print checklist) → event-day hub (contacts, tips, shipment status) → completion + feedback → XP/stamina update. Contextual tips and reminders at each stage.

## Admin Experience
Event import (CSV/Sheet), availability overview, allocation board with score explainability, approvals (allocation + travel), checklist/shipment tracking, monthly schedule, inactive coach alerts, analytics.

## Phases
0. Discovery (1 wk): confirm rules, weights, data sources, sample data from past months.
1. Foundation (2 wks): repo, auth, DB schema, roles, CSV import, design system.
2. Coach profile + availability (2 wks): trainer card, form, meters.
3. Allocation engine (3 wks): filters, scores, pairing, admin board, backtest vs historical allocations.
4. Journey hub (2 wks): status workflow, checklists, reminders, Calendly, approvals.
5. World map + gamification (2–3 wks): map, badges, levels, animations.
6. Pilot (2 wks): one month with real staff, feedback, tuning.
7. Launch + iterate: travel-cost API, Slack bot, mobile PWA.

## Risks / Open Questions
- Source of truth for events (Sheet/Airtable/internal DB)? 
- Travel cost data: API vs manual tiers
- Fairness vs optimality; how admins override
- Stamina rules (cost per event, regen rate)
- Privacy for age/location data
- Map art: custom illustration vs SVG nodes (start with SVG)

## Success Metrics
Allocation time cut >70%, pre-event call booked ≥95% by T-14 days, travel booked on time, coach satisfaction/NPS, acceptance rate of auto-suggestions.
