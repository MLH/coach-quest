# Zoho → coaCh profile

The profile carries the **Coach Profile** variables from the programme doc — age,
driver's licence, event preferences, location, home airport, skill set, Calendly link,
stamina bar, experience meter — plus the staffed-event history Zoho already records.
Nothing else: availability, onboarding checklists, contact details and programme
metrics stay in Zoho for the allocation work rather than crowding the card.

Two owners, visible in the type (`packages/shared/src/coach-profile.ts`):

| Half | Owner | Where it lives | Who can change it |
|---|---|---|---|
| `profile.zoho` | Zoho Creator | Regenerated from the `hackathons` app on every sync | Nobody in Coach Quest — edit the Zoho record |
| `profile.app` | Coach Quest | `localStorage` today, `apps/api` next | The coaCh, in the settings card |

`CoachProfileEdits` is `Pick<CoachAppState, "skills" | "eventPreferences" | "hasDriversLicense">`,
so a Zoho-owned field cannot be written locally even by mistake.

## Source reports

Workspace `mlhacks`, app `hackathons`. Report reads only — no Creator write scopes.

| Report | Row means | Feeds |
|---|---|---|
| `Staff_Report` (form `Staff`) | one MLHer | name, league, active, date of birth → age, town, airport, Calendly slug, first event, assignment counts |
| `All_Member_Event_Assignments` | one assignment | staffing history: event, league, dates, lead flag, sponsor categories, attendees |

`Staff.Type` is the filter: the same form also holds Event Staff, Streamers and other
MLHers. Only `Type == "Coach"` records become profiles.

## Field map

| Zoho field | Profile field |
|---|---|
| `ID` | `recordId`, `CoachProfile.id` |
| `Display_Name`, `First_Name`, `Last_Name`, `Preferred_Name` | `displayName`, `firstName`, `lastName`, `preferredName` |
| `Type`, `League`, `Active` | `staffType`, `league`, `active` |
| `Date_of_Birth` | `age` (computed at sync; `dd-MMM-yyyy` and ISO both parse) |
| `Address_City`, `Address_Region`, `Address_Country_Code` | `location.*` |
| `Preferred_Airport`, `Travel_Starting_Location` | `preferredAirport`, `startingLocation` |
| `Calendly_Slug` | `calendlySlug` → the card's pre-event call button |
| `Debut_Hackathon` | `firstEvent` |
| `Number_of_Assignments`, `Date_of_Last_Assignment`, `Months_Since_Last_Assignment` | `metrics.*` |
| assignment rows via the `Staff` lookup | `staffingHistory[]` |

Fields the doc lists that Zoho does not track start as `null` — driver's licence,
training progress, workshop and on-call training. The card renders them as unset
("Not set"), never as a fabricated `false` or `0`.

## Gamification is seeded, not synced

`seedExperience` = 150 XP per event + 100 per lead + 300 senior bonus;
`seedStamina` drains 22 per event in the last 90 days; badges (First Event, Senior,
Globe Trotter, Team Lead, Veteran) are derived from history. Once a coaCh has stored
`app` state, later syncs keep it — re-syncing never resets earned XP.

## Generating profiles

```bash
export ZOHO_CLIENT_ID=... ZOHO_CLIENT_SECRET=... ZOHO_REFRESH_TOKEN=...
npm run sync:zoho          # writes apps/web/public/zoho-profiles.json (gitignored)
npm run dev
```

The sync writes the **raw report rows**, not our model, so mapping stays in one place
(`mapZohoProfile`) and the script never learns our types. `loadSnapshot()` prefers that
file and falls back to the synthetic coaChes in `zoho/syntheticRows.ts`, which is why the
UI is reviewable without real staff data. Real rows hold personal data: the snapshot is
gitignored and must never be committed.

## Styling

UI follows `design/STYLE_GUIDE.md`: tokens from `apps/web/src/styles/tokens.css`, pixel
display font for headings and meter labels, body text at 14px, semantic colours (yellow
XP, green stamina, purple badges, red CTA), 2–3px borders and the hard pixel shadow. No
Tailwind — component classes live in `apps/web/src/styles/components.css`.

## Known limits

- `Coach_Hiring_by_Month` is a summary/chart report; Creator's records API refuses to
  page it (`code 2930`). Hiring trends need its underlying form or a UI export.
- No auth or per-coaCh scoping until `apps/api` exists, which is why the snapshot is
  dev-only and edits live in `localStorage`.
- The journey stepper waits for the allocation model: there is no allocation status to
  show yet, and a static stepper would be decoration.
- Availability is intentionally off this card. The monthly availability form is what
  the allocation engine will read next.
