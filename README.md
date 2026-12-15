# Coach Quest

Gamified event allocation and Coach hub for MLH staff. See [docs/project-plan.md](docs/project-plan.md).

## Structure

| Path | Owner | Purpose |
|---|---|---|
| `apps/web` | @rosendopili | React + Vite UI: Coach Profile, World Map, design system |
| `packages/matching` | @beahenry-source | Pure TS coach-to-event scoring and allocation logic |
| `packages/shared` | both | Shared types (the contract) and mock fixtures |
| `apps/api` | later | Express + Postgres |

## Getting started

```bash
npm install
npm run dev        # web app
npm test           # matching tests
npm run typecheck
```

## Workflow

- Branch per feature, open PRs into `main`; CODEOWNERS requests review automatically.
- Changes to `packages/shared` types need both owners' review, since they affect both sides.
- The UI builds against `mockCoaches` / `mockEvents` until the matching engine is wired in.
