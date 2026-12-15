# Agent instructions

- UI work in `apps/web`: read and follow `design/STYLE_GUIDE.md`. Tokens: `design/tokens.json`, `apps/web/src/styles/tokens.css`.
- Never hard-code colors/spacing; use CSS variables.
- Types come from `@coach-quest/shared`. Changing them affects `packages/matching`; call it out in the PR.
- `packages/matching` must stay pure TypeScript (no React/DB imports).
- Before finishing: `npm run typecheck && npm run build`.
