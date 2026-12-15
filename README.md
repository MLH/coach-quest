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

## coaCh profiles

Every coaCh profile is generated from Zoho: `Staff_Report` for the person,
`All_Member_Event_Assignments` for staffing history, `All_Availabilities` for open
weekends. See [docs/zoho-coach-profiles.md](docs/zoho-coach-profiles.md) for the field
map and the editable/read-only split.

```bash
export ZOHO_CLIENT_ID=... ZOHO_CLIENT_SECRET=... ZOHO_REFRESH_TOKEN=...
npm run sync:zoho  # writes apps/web/public/zoho-profiles.json (gitignored, real data)
npm run dev
```

Without a snapshot the app loads synthetic coaChes so the profile UI is reviewable
without live staff data.

Editing is split by owner: the trainer card (bio, headline, pronouns, avatar), skills,
league preferences and gamification state are Coach Quest's and editable in the UI;
identity, contact, travel, onboarding, availability and event staffing history are
Zoho's and read-only, because Zoho is the system of record for them.

## Workflow

- Branch per feature, open PRs into `main`; CODEOWNERS requests review automatically.
- Changes to `packages/shared` types need both owners' review, since they affect both sides.
- The UI builds against `mockCoaches` / `mockEvents` and generated coaCh profiles until
  the matching engine is wired in.
