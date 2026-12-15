# Coach Quest

Gamified event allocation and coaCh hub for MLH staff. See [docs/project-plan.md](docs/project-plan.md).

## Structure

| Path | Owner | Purpose |
|---|---|---|
| `apps/web` | @rosendopili | React + Vite UI: Coach Profile, World Map, design system |
| `packages/matching` | @beahenry-source | Pure TS coaCh-to-event scoring and allocation logic |
| `packages/shared` | both | Shared types (the contract) and mock fixtures |
| `apps/api` | later | Express + Postgres |

## Getting started

```bash
npm install
npm run dev        # web app
npm test           # mapping + matching tests
npm run typecheck
```

UI work follows [design/STYLE_GUIDE.md](design/STYLE_GUIDE.md): tokens from
`apps/web/src/styles/tokens.css`, component classes in `apps/web/src/styles/components.css`.

## The demo link

For a look at the app without a Zoho record or an access link of your own, open
`/?t=keyboard-koala-demo-quest-link`. It signs in as an invented coaCh (Keyboard Koala) as
a Full Time MLHer, with a synthetic profile that reads nothing from real data.

## Demo

[coach-quest-demo.mp4](docs/media/coach-quest-demo.mp4) — 47 seconds of the whole loop: a coaCh
submits availability, MLH's allocation engine proposes who staffs each event, and the
coaCh's journey advances on the map as tasks close. It runs on the public demo link
(`/?t=keyboard-koala-demo-quest-link`), so every record in it is synthetic.

## coaCh profiles

Every coaCh profile is generated from Zoho: `Staff_Report` for the person,
`All_Member_Event_Assignments` for the staffed-event history. The card shows the Coach
Profile variables from the programme doc — age, driver's licence, event preferences,
location, home airport, skill set, Calendly link, stamina bar and experience meter —
plus that history. See [docs/zoho-coach-profiles.md](docs/zoho-coach-profiles.md).

```bash
export ZOHO_CLIENT_ID=... ZOHO_CLIENT_SECRET=... ZOHO_REFRESH_TOKEN=...
npm run sync:zoho  # writes apps/web/public/zoho-profiles.json (gitignored, real data)
npm run dev
```

Without a snapshot the app loads synthetic coaChes so the profile is reviewable without
live staff data.

Ownership is in the type: `profile.zoho` is a read-only mirror (identity, airport,
Calendly, first event, staffing history), `profile.app` is Coach Quest's and editable in
the settings card (skill set, event preferences, driver's licence).

## Workflow

- Branch per feature, open PRs into `main`; CODEOWNERS requests review automatically.
- Changes to `packages/shared` types need both owners' review, since they affect both sides.
- The UI builds against `mockCoaches` / `mockEvents` and generated coaCh profiles until
  the matching engine is wired in.
