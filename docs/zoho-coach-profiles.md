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

`CoachProfileEdits` is `Pick<CoachAppState, "skills" | "customSkills" | "eventPreferences" |
"hasDriversLicense" | "availability" | "photo">`, so a Zoho-owned field cannot be written
locally even by mistake. `skills` stays a closed vocabulary (`CoachSkill`) so matching can
rely on it; a coaCh who does something the list misses types it into `customSkills`
itself, at most three, kept apart from the fixed set for exactly that reason.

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

## Cartoons

Zoho answers a file field with an API path, not a public URL, and the download needs
the same OAuth token — so the browser cannot link to Zoho directly and the sync copies
the files. `collectCartoons` reads `MLHer_Cartoon` (falling back to `MLHer_Cartoon1`),
plus `Reference_Photo_1..3` as a backup, downloads each into `public/coach-art/`, and
records the local path in the snapshot's `cartoons` map. The card renders the cartoon,
falls back to initials, and never shows a broken image: HEIC reference photos are
skipped because browsers cannot display them. A deployed `apps/api` should upload these
to object storage instead of the public directory.

The delivered art is square (2362 × 2355 in the files checked), sits on its own
cyan background and carries a white sticker outline — not a transparent cut-out. The
avatar panel therefore stops painting MLH blue behind it and shows the art edge to edge
at a 1:1 crop with a black border, which is why a circle crop would have cut the outline.
Those files are also around 1MB each; a deployed pipeline should write a ~512px thumbnail
rather than ship the full-size JPEG per card.

### When there is no cartoon

The card falls back in this order: MLH cartoon → the coaCh's own uploaded photo → the
reference photo Zoho holds → initials. A coaCh can add or replace their photo from the
avatar panel or the settings card; the cartoon wins when it exists and cannot be
overridden, because it is Zoho's.

Uploads are validated on the client (`imageFileError`): images only, SVG refused so a
stored SVG cannot carry script, and a 6MB cap. The file is downscaled to 512px on a
canvas and kept as a WebP data URL, so it fits in the same local store as the other
coach-owned fields. Once `apps/api` exists the upload should become a real object-storage
write with a server-side type check, since a data URL in `localStorage` is a placeholder,
not a media pipeline.

## Availability

Availability is submitted **in the app**, not read from the Zoho Availability form:

- Each of the next six weekends is a row. The coaCh ticks any of **Fri, Sat, Sun, Mon**,
  which covers a two-day (Sat–Sun) and a three-day (Fri–Sun) weekend without asking for a
  separate "type".
- Each weekend carries a return constraint: **flexible**, or a local **must-be-home-by**
  time with its time zone (defaulted to the browser zone). Neither starts selected —
  `homeBy` is null until the coaCh answers, because a pre-ticked "flexible" would promise
  an open weekend they never agreed to.
- Submissions land in `profile.app.availability` and the card shows the nearest open
  weekend in a NEXT OPEN row. They persist in `localStorage` with the other coach-owned
  fields until `apps/api` stores them.

Writing submissions back into Zoho's Availability form is a deliberate follow-up rather
than something this PR guesses at: it needs a decision on whether the app stays the
source of truth or Zoho keeps it, and Creator writes need write scopes.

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

## Access: one profile per personal link

The profile is gated the way Zoho's editable link gates a staff record: one person,
one record, no directory. Zoho's version is a per-record token on its own private
app — `creatorapp.zohopublic.com/mlhacks/hackathons/...` answers **403 "Zoho Creator
Report inaccessible"** to anyone who is not signed in, so the token narrows what a
signed-in person may edit rather than replacing the login.

Coach Quest copies the effect with bearer links, because it has no Zoho session to
lean on:

- `npm run sync:zoho` mints one token per coaCh (`data/access-links.json`, gitignored,
  mode 600) and stores only its SHA-256 in `data/access-tokens.json`. Tokens are kept
  across runs, so a link already sent keeps working.
- A coaCh opens `https://<host>/?t=<token>`. The app keeps the token and asks
  `apps/api` for one profile; the API answers with that record's staff row, its
  assignments and its art paths, and `401` for anything else. There is no endpoint
  that lists coaChes.
- Art is served per person too (`/api/art?token=…&name=…`, only the files the
  snapshot lists for that record), so no cartoon or reference photo sits in `public/`.
- Nothing about a real coaCh ships in the JavaScript: the built bundle has no snapshot
  and no fetch for one. `?demo=1` loads the synthetic coaChes and is for review only.

Known limit: a link is a bearer credential — anyone holding it sees that profile. When
`apps/api` has a Zoho OAuth client, the same server can swap the token for "sign in with
Zoho" and verify the person against their own Staff record, which is the real parity.

## Map

The map is its own page (`#map`), separate from the profile. Coastlines are real
Natural Earth 1:110m land, projected equirectangularly onto the map's 1000 × 500 units
and committed as path data in `apps/web/src/lib/worldLand.ts`; the plateau edge is the
same path pushed down and darkened. Pins and routes are DOM elements over that art.

`lib/geo.ts` holds the projection, the three region zooms (North America, Europe,
APAC), the country → region table and country/subdivision centroids. A coaCh's pin
comes from their Zoho country and state, falling back to the country and then to no
pin — it never invents a position.

### What the map is prepped for

`components/WorldMap.tsx` already takes the shapes the workflow needs:

- `MapPin.kind` — a `coach` pin (a circle) or an `event` pin (a diamond, i.e. a level).
- `MapPin.state` — the guide's node states `locked | available | assigned | in-progress |
  cleared`, so an event pin can show where the coaCh is in the allocation.
- `MapRoute` — a leg from one coordinate to another, drawn dashed. The journey layer
  fills this once events carry coordinates.
- `packages/shared/src/journey.ts` — the allocation lifecycle
  (`proposed → approved → travel_booked → call_booked → staffed → completed`) and the
  nine per-allocation checklist items from `docs/project-plan.md`, as typed data.
  `journeyCheckpoints()` turns them into the map page's checkpoint list; today it is
  called with an empty "done" set because nothing records progress until Core does.

The gap to close before the route draws itself: Zoho assignments carry an event
identifier and dates but no coordinates, so event pins need a location source (the
event record's latitude/longitude, or a lookup by event identifier).

## The journey and the event pack

The map draws two roads per assignment. The coaCh's road runs from their home to the
venue and carries the milestones they and MLH close — travel approval and allocation
approval belong to MLH, the pre-event call, printed checklist and sponsor activations
belong to the coaCh. T-shirts, MLHer cartoons and paired-coaCh reminders are not on it:
they are not work either party closes for a single event.

Equipment does not travel with the coaCh. The event pack ships from the MLH store to the
venue on its own road, and its status (`not_started`, `packing`, `shipped`, `in_transit`,
`delivered`) is read from the allocation import as `Event_Pack_Status` and attached to the
assignment by the API. An assignment whose import has no status reads as not started
rather than pretending the box is moving.

## The public demo link

`?t=keyboard-koala-demo-quest-link` signs in as **Keyboard Koala**, an invented coaCh, as a
Full Time MLHer so the directory and the map are both visible. It is served from
`apps/api/src/demo.mjs` and never reads `data/`: the profile, the assignments and the
event pack's status are all synthetic, so the link can be handed to anyone without
exposing a real person. It also works on a deployment whose sync has never run.
