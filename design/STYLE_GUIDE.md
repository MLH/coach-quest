# Coach Quest Style Guide (agent-friendly)

Audience: humans and coding agents building UI. Follow the **Rules** exactly; use the **Recipes** as copy-paste starting points. Tokens live in `design/tokens.json` and `apps/web/src/styles/tokens.css`.

## Rules (MUST / MUST NOT)

1. MUST use CSS variables from `tokens.css`. MUST NOT hard-code hex colors, px spacing, or fonts.
2. MUST use only MLH brand colors. No new hues. Tints via `color-mix()` with `--mlh-white`/`--mlh-black` only.
3. Background is `--color-bg` (navy). Cards use `--color-surface` with a 2–3px `--color-border` border and `--shadow-pixel`.
4. Primary actions: `--color-primary` (red) fill, white text. Secondary: `--color-secondary` (blue). One primary action per view.
5. Display font (`--font-display`, pixel style) ONLY for titles, level numbers, labels on bars/badges. Body text always `--font-body`. Minimum body size 14px.
6. Semantic colors are fixed: **yellow = XP/stars/available**, **green = stamina/success/cleared**, **orange = warning/in-progress**, **purple = badges/achievements**, **red = primary CTA/danger**, **blue = assigned/info**.
7. Never rely on color alone: pair state colors with an icon or text label. Text contrast must be WCAG AA (white on navy/black/blue/red passes; do NOT put white on yellow or green, use `--mlh-black`).
8. Shapes: chunky, rounded (`--radius-md`/`--radius-lg`), 2–3px borders, hard drop shadow (no blur). Playful, not glossy.
9. Motion: short (150–300ms) bouncy easing for gains (XP, badge unlock), and respect `prefers-reduced-motion` (disable animation).
10. Copy tone: encouraging, game-like, concise ("Level up!", "Quest accepted"). Never blame the Coach.

## Inspiration → design language
(Derived from the reference images: a 16-bit Super Mario World–style world map and a Pokémon Trainer Profile card. Reference images are third-party art and are NOT committed; recreate the *layout and feel* with original assets.)

### World map (16-bit overworld)
Observed traits to reproduce:
- **Pixel-art, flat top-down with slight 3D depth**: continents are raised plateaus with brown/tan **cliff edges** and a hard shadow below, floating on a flat saturated **ocean blue** (use `--mlh-blue` family; no gradients or waves beyond simple pixel sparkles).
- **Biomes by region**: grassland green (`--mlh-green`) for most land, sand/tan desert, pale ice-blue/white for polar and northern regions. Decorative pixel trees, hills, mountains, and small clouds fill empty land. Keep decoration low-contrast so nodes stay readable.
- **Paths**: cream/yellow winding roads (`--mlh-yellow` tinted toward `--mlh-white`) connect nodes within a continent; **dotted white lines** connect continents across sea (flights/travel routes).
- **Nodes = levels**: small icons on the path. Use a *dot* for a standard event, a *castle/fortress* for high-priority (league 1) or 2-staff 800+ events, a *ship* or *plane* icon for travel-heavy stops. Node states: `locked` (grey), `available` (pulsing yellow), `assigned` (blue), `in-progress` (orange), `cleared` (green + star).
- Render at a low internal resolution (e.g. 400×240 SVG viewBox / `image-rendering: pixelated`) and scale up with integer steps so edges stay crisp.
- Coach avatar sprite stands on the current node and **hops along the path** to the next assigned event.
- Clicking/focusing a node opens a **level card** (event name, dates, city, travel tips, checklist).
- Map is SVG so nodes are focusable DOM elements (keyboard navigable, ARIA labels). Project event `lat`/`lng` onto a stylized equirectangular layout; keep the continent art as a background layer separate from interactive nodes.

### Coach profile (Trainer Profile card)
Observed layout to reproduce (landscape card, ~16:9):
- **Frame**: thick black rounded outer border (`--mlh-black`, 6–8px) around a cream/off-white panel; panels inside have rounded corners and thin black rules. Cream is `--mlh-white` (do not add a new cream color).
- **Header banner** (full width, pill/rounded): MLH-branded title "COACH PROFILE" in a heavy geometric rounded sans, with a badge-style emblem at each end (the Poké Ball slots become MLH logo/league emblem).
- **Left column**: large full-body **avatar/portrait** panel; below it an **"Other"** strip (small sprites/thumbnails) → use for *past events / cleared locations*.
- **Center info box** (white, rounded, black border): bold uppercase `LABEL:` with right-aligned value rows:
  NAME · AGE · REGION · HOME AIRPORT/TOWN · CLASS (Rookie / Coach / Senior) · FIRST EVENT · FAVORITE EVENT TYPE · BADGES EARNED. Add LEVEL here.
- **Right 2×3 grid of team cards** (six slots). Each card: art on the left with a ball-style **league badge** in the corner, name + `Lv.` header with an underline, a small "Met at / first staffed" subline, a **MOVES** list of 4 underlined rows, and an **ITEM** line with icon. Map this to:
  - card = a staffed event or a featured skill track
  - `Lv.` = coach level at that event (or event priority)
  - MOVES (4 rows) = skills (hardware, web, ML, languages…)
  - ITEM = kit/hardware or shipment item (t-shirts, hardware, cartoon)
  - ball badge = league badge color
- Add what the reference lacks: **Experience meter** (yellow) and **Stamina bar** (green) under the avatar or in the info box, a journey stepper, Calendly button, and training progress.
- Seniority (10+ events): gold (`--mlh-yellow`) outer frame.
- Typography: card headings are heavy, uppercase, tightly tracked; body labels are uppercase small caps. Use `--font-display` for headings, `--font-body` uppercase for row labels.
- Responsive: collapse to a single column on narrow screens (avatar → info box → cards).

## Recipes

### Card
```css
.card {
  background: var(--color-surface);
  color: var(--color-text);
  border: 3px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-pixel);
  padding: var(--space-4);
}
.card--senior { border-color: var(--mlh-yellow); }
```

### Segmented meter (XP / stamina)
```tsx
function Meter({ value, max = 100, kind }: { value: number; max?: number; kind: "xp" | "stamina" }) {
  const pct = Math.round((value / max) * 100);
  return (
    <div role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}
         aria-label={kind === "xp" ? "Experience" : "Stamina"}
         className={`meter meter--${kind}`}>
      <div className="meter__fill" style={{ width: `${pct}%` }} />
      <span className="meter__label">{value}/{max}</span>
    </div>
  );
}
```
```css
.meter { position: relative; height: 16px; background: var(--mlh-grey-85);
  border: 2px solid var(--mlh-black); border-radius: var(--radius-pill); overflow: hidden; }
.meter__fill { height: 100%; transition: width 300ms cubic-bezier(.34,1.56,.64,1); }
.meter--xp .meter__fill { background: var(--color-xp); }
.meter--stamina .meter__fill { background: var(--color-stamina); }
.meter__label { position: absolute; inset: 0; display: grid; place-items: center;
  font: 10px var(--font-display); color: var(--mlh-white); }
@media (prefers-reduced-motion: reduce) { .meter__fill { transition: none; } }
```

### Map node
```tsx
type NodeState = "locked" | "available" | "assigned" | "in-progress" | "cleared";
<g role="button" tabIndex={0} aria-label={`${event.name}, ${state}`} className={`node node--${state}`}>
  <circle r={14} fill={`var(--node-${state})`} stroke="var(--mlh-black)" strokeWidth={3} />
  {state === "cleared" && <text textAnchor="middle" dy="5">★</text>}
</g>
```

### Button
```css
.btn { font: 12px var(--font-display); padding: var(--space-3) var(--space-5);
  border: 3px solid var(--mlh-black); border-radius: var(--radius-md);
  box-shadow: var(--shadow-pixel); cursor: pointer; }
.btn--primary { background: var(--color-primary); color: var(--mlh-white); }
.btn--secondary { background: var(--color-secondary); color: var(--mlh-white); }
.btn:active { transform: translateY(3px); box-shadow: none; }
.btn:focus-visible { outline: 3px solid var(--mlh-yellow); outline-offset: 2px; }
```

## Component → data mapping (`@coach-quest/shared`)
| UI | Source |
|---|---|
| XP meter / level | `Coach.experience` (suggest level = floor(xp / 500) + 1) |
| Stamina bar | `Coach.stamina` (0–100) |
| Senior frame | `Coach.eventsCompleted >= 10` |
| Inactive warning (orange) | `Coach.lastAllocationDate` older than threshold |
| Map node position | `MlhEvent.lat/lng` |
| Node size/stars | `MlhEvent.leaguePriority` |
| Journey stepper | `Allocation.status` |
| Level checklist | `Allocation.checklist` |

## Agent checklist before opening a PR
- [ ] No hex literals or raw px outside `tokens.css`
- [ ] Semantic colors used per Rule 6; text contrast AA
- [ ] Interactive elements keyboard-focusable with visible focus ring
- [ ] Reduced-motion respected
- [ ] State shown with icon/text, not color alone
- [ ] Uses types from `@coach-quest/shared`

## References
- Map: https://www.reddit.com/r/MapPorn/comments/b3qqvd/complete_world_map_version_super_mario_world_style/ · https://www.mariowiki.com/Grand_World_Map
- Profile: https://www.reddit.com/r/PokemonSwordAndShield/comments/huaz08/made_a_trainer_profile_template_for_my_dream_team/
