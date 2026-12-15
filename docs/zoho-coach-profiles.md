# Zoho → coaCh profile

Everything a coaCh profile shows comes from one of two owners. This document is the
contract between them; `packages/shared/src/coach-profile.ts` enforces it in the type.

| Half | Owner | Where it lives | Who can change it |
|---|---|---|---|
| `profile.zoho` | Zoho Creator | Regenerated from the `hackathons` app on every sync | Nobody in Coach Quest — edit the Zoho record |
| `profile.app` | Coach Quest | `localStorage` today, `apps/api` next | The coaCh (and admins) in the profile UI |

Splitting the profile into two objects means a field's owner is visible in the type.
There is no per-field flag to drift, and a stale local copy can never shadow Zoho.

## Source reports

Workspace `mlhacks`, app `hackathons`. All reads are report reads, so nothing here
needs Creator write scopes.

| Report | Row means | Feeds |
|---|---|---|
| `Staff_Report` (form `Staff`) | one MLHer | identity, contact, travel, education, training, milestones, metrics, onboarding checkboxes |
| `All_Member_Event_Assignments` (form `Member_Event_Assignments`) | one assignment | staffing history, lead flags, travel due dates, sponsor categories |
| `All_Availabilities` (form `Availability`) | one open weekend | availability windows |

`Staff.Type` is the filter: the same form also holds Event Staff, Streamers and other
MLHers. Only `Type == "Coach"` records become profiles.

## Field map (Zoho → profile)

`zoho` half — read-only:

| Zoho field | Profile field |
|---|---|
| `ID` | `recordId`, `CoachProfile.id` |
| `Display_Name`, `First_Name`, `Last_Name`, `Preferred_Name` | `displayName`, `firstName`, `lastName`, `preferredName` |
| `Type`, `Types`, `League`, `Pricing`, `Active` | `staffType`, `staffTypes`, `league`, `pricing`, `active` |
| `Start_Date`, `End_Date` | `startDate`, `endDate` |
| `Email`, `Phone`, `Address_City`, `Address_Region`, `Address_Country_Code` | `contact.*` |
| `Travel_Starting_Location`, `Preferred_Airport`, `Country`, `Share_Rooms`, `Dietary_Restrictions`, `Passport_Issuing_Country`, `Passport_Expiration_Date` | `travel.*` |
| `GitHub_Profile_URL`, `Twitter`, `Calendly_Slug`, `Pre_Event_Link`, `Staff_Editable_Permalink` | `links.*` |
| `School`, `Major`, `Expected_Graduation_Date` | `education.*` |
| `Gemini_Demo_Training_Status(_Updated_At)` | `training.*` |
| `Debut_Hackathon`, `First_Solo`, `Paired_Hackathon`, `Cohort_Hackathon` | `milestones.*` |
| `Months_in_Program`, `Number_of_Assignments`, `Activity_Ratio`, `Activity_Ratio_Last_Year`, `Date_of_Last_Assignment`, `Months_Since_Last_Assignment` | `metrics.*` |
| 36 `DECISION_BOX` onboarding fields | `onboarding[]` |
| `Availability` rows | `availability[]` |
| `Member_Event_Assignments` rows (via `Staff` lookup) | `staffingHistory[]` |

`app` half — editable in Coach Quest:

| Field | Why it is not in Zoho |
|---|---|
| `pronouns`, `avatarEmoji`, `headline`, `bio` | trainer-card personality, gamification-owned |
| `skills`, `eventPreferences` | inputs to the matching engine |
| `experience`, `stamina`, `achievements` | gamification state |

Gamification is *seeded* from Zoho, never synced over: `seedExperience` derives XP from
assignment count + leads + senior bonus, `seedStamina` drains per event in the last 90
days, and `deriveAchievements` awards badges from staffing history (First Event, Senior
coaCh, Globe Trotter, Hardware Hero, Pre-Call Pro, Veteran). Once a coaCh has a stored
`app` state, a later sync keeps it — re-syncing does not reset earned XP.

## Generating profiles

```bash
# Zoho OAuth self-client, or a short-lived token
export ZOHO_CLIENT_ID=... ZOHO_CLIENT_SECRET=... ZOHO_REFRESH_TOKEN=...
npm run sync:zoho          # writes apps/web/public/zoho-profiles.json (gitignored)
npm run dev
```

The sync writes the **raw report rows**, not our model, so the mapping stays in one
place (`mapZohoProfile`) and the script never learns our types. `loadSnapshot()` prefers
that file and falls back to the synthetic coaChes in `zoho/syntheticRows.ts`, which is
why the UI is reviewable without real staff data. Real rows hold personal data and must
never be committed: `apps/web/public/zoho-profiles.json` is in `.gitignore`.

With no snapshot present the app shows a "synthetic preview" note in the directory.

## Known limits

- Creator returns only the columns in a report view, and the `Staff` report does not
  expose all 36 onboarding checkboxes. The sync records which fields it saw
  (`staffFields`) and the UI renders the rest as **unknown** (`done: null`), never as
  unticked — so a profile cannot understate completion. Widen the report view in Zoho
  to bring more checkboxes into the known count.
- `Coach_Hiring_by_Month` is a summary/chart report; Creator's records API refuses to
  page it (`code 2930`). Hiring trends need either its underlying form or an export.
- Profiles are public to whoever can load the page today: there is no auth or
  per-coaCh scoping until `apps/api` lands, which is why the snapshot is dev-only.
- Edits live in `localStorage`; clearing site data or switching browsers loses them.
  `apps/api` replaces `profileRepository`'s write path without changing the components.
- `availability` is mapped but not yet editable: opening/blocking weekends stays in
  Zoho's monthly form.
