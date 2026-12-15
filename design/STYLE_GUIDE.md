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
- **Biomes by region**: grassland for most land, sand for deserts, pale ice for polar regions — each filled with a **mottled texture tile**, never a flat colour and never a grid: a base tone with two rounded patches one step lighter and darker, plus a few 2px speckles. Clumps of canopy (`--map-canopy` under `--map-canopy-light` highlights) stand in for forest; mountains are tan rock (`--map-rock` over `--map-rock-dark`) with a ground shadow and a pale cap. Keep decoration low-contrast so nodes stay readable.
- **Paths**: cream/yellow winding roads (`--mlh-yellow` tinted toward `--mlh-white`) connect nodes within a continent; **dotted white lines** connect continents across sea (flights/travel routes).
- **Nodes = levels**: a **signpost** (pole, pennant, shaded foot) marks each milestone on a route — grey pending, yellow next, green done. The event a coaCh is travelling to is a *building* (see Sprite language), and the coaCh is the aircraft sprite. Node states: `locked` (grey), `available` (yellow), `assigned` (blue), `in-progress` (orange), `cleared` (green + star).
- Render on a fixed internal grid (the map uses a 1000 × 500 viewBox) and scale up in whole steps so pixel edges stay crisp.
- **The ground is pixel art too.** Coastlines, biomes, foliage and peaks are drawn at map coordinates and then rasterized to a common grid of `PIXEL` (3) screen pixels per cell, with nearest-neighbour sampling and `image-rendering: pixelated`. Nothing on the map — land or sprite — is smoother than anything else, at any zoom: the raster is rebuilt per region so a ground pixel is always the same size as a sprite cell.
- The travelling coaCh is an **aircraft sprite** standing at their home, moving node by node along the flight line as milestones complete. It is drawn from above with its nose along +x, so `rotate(heading)` points it along the route, and it rides a few pixels off the flight line so it never sits on the home pin or a milestone.
- **Equipment takes a different road.** The event pack — the box of kit an event needs — ships from the MLH store straight to the venue, drawn as its own quieter arc on the other side of the route with a parcel sprite on it, at a position set by its status (not started → packing → shipped → in transit → delivered). It is never one of the coaCh's milestones.
- Clicking/focusing a node opens a **level card** (event name, dates, city, travel tips, checklist).
- Map is SVG so nodes are focusable DOM elements (keyboard navigable, ARIA labels). Project `lat`/`lng` onto an equirectangular layout; keep the land art as a background layer separate from interactive nodes, sprites and labels.

### Sprite language: buildings, aircraft and milestones

Four sprite families carry the map's story, and they are **pixel art on the same grid as the terrain**, never smooth vector drawings — a smooth roof next to mottled ground reads as clip art pasted on a map. Each sprite is a character grid in `apps/web/src/features/coach-profile/lib/sprites.ts` (`VENUE_SPRITE`, `AIRLINER_SPRITE`, `SIGNPOST_SPRITE`, `PARCEL_SPRITE`), drawn as flat rects with `shape-rendering: crispEdges`.

- **Rows of cells, one tone each.** Every cell is a whole pixel of the sprite; a 1-cell step in the grid is a visible 1-pixel step on screen. No diagonals, no curves, no anti-aliasing.
- **No black outlines.** Form comes from a tone one step darker than the face it edges, exactly as the terrain's mountains and canopy clumps are drawn. An outline in ink is what made the old sprites look pasted on.
- **One palette, shared with the ground.** Roof `--map-sprite-roof`/`-dark` (the cliff family), walls `--map-sprite-cream`/`-dark`, glass and ground shadow `--map-sand`/`--map-rock-dark`, dark detail `--map-sprite-ink`, pole `--map-cliff-dark`. `--mlh-yellow` is the single accent and means "this is where you are going".
- **One cell size for everything.** `PIXEL` (3) sets it: a sprite cell and a rasterized ground pixel are both 3 screen pixels, so the map has a single visible pixel size at any zoom. Sprites are counter-scaled by `1 / zoom.scale` to hold that size while the ground raster is rebuilt per region.

**Event building (the destination).** The university hosting the event, front-on and wide, in the manner of a 16-bit RPG gym:

**Event building (the destination).** A front-on building on a terrain plinth, in the manner of a gym from a 16-bit RPG:

- **Plinth**: a 40 × 6 strip of ground under the building (`--map-land`, or `--map-sand` in a desert), speckled with 1px dots two steps darker. It grounds the sprite on the map.
- **Walls**: two-tone — light face `--map-ice`-light on the front, one step darker on the side, so the volume reads without shading tricks. Never the same tone as the plinth.
- **Roof**: the building's accent colour, with a horizontal crown and 1–3 emblem bands. Depth comes from a second roof plane one shade darker.
- **Entry**: an arch or door in lit cream (`--map-sand` toward white). This is the brightest point of the sprite and doubles as the "you are going here" cue.
- **Windows**: 3 × 3 sand panes when the event is assigned, ink when `locked`.
- **Emblem**: a circular medallion centred on the roof or above the door, in the league's colour. It is the one place a second accent colour is allowed.
- **Style**: the same anatomy renders in any of nine architectural languages — Original, Art Deco, Art Nouveau, Greco-Roman, Neo-Andean, Moorish, Rumah Gadang, Shoin-zukuri, Victorian. Assign a style per event (or per league) so a map of many events does not repeat one silhouette.
- **Label**: the event name under the plinth in `--font-display` at 8px, uppercase, `--mlh-black` on the plinth tone, truncated to 18 characters.
- **Size for importance**: 24 × 24 for a standard event, 32 × 32 for a 2-staff / 750+ attendee event, 40 × 40 for a flagship (league priority 1). Never scale a sprite by a non-integer factor.

**Aircraft (the travelling coaCh).** A side-on airliner, nose to the right:

- **Grid**: 32 × 16 with the fuselage 3–5px tall. Wings and engines hang below as a single shadow block; landing gear only when parked.
- **Hull**: `--mlh-white` body with a `--map-mountain` underside for volume. Cockpit windows a 3px navy wedge at the nose; the cabin a row of 1px navy dots.
- **Livery**: two cheatline stripes in the league's colour along the fuselage, and a tail fin in the same colour carrying the MLH emblem. The livery is the league identifier; the hull stays neutral so sprites read against both ocean and land.
- **Motion**: bob 1px vertically every 400ms while in flight; travel along the path as a `transform` transition (600ms ease). Rotate to the path heading, clamped to ±20° so the sprite never reads sideways or upside down. Under `prefers-reduced-motion`, no bob and an instant reposition.
- **Scale**: one sprite size (32 × 16) at every zoom, counter-scaled against the map so it never shrinks into a dot.
- **Parked vs travelling**: parked at home with gear down before the first milestone; airborne once the first is done; landed (gear down, no bob) at the destination when all are complete.

**Both families:** decorate, never carry meaning alone — every sprite is `aria-hidden` with its name in the DOM next to it, and node state is also shown by colour *and* a text label in the level card.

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
| Map node position | `CoachProfile.zoho.location` (home) and `MlhEvent.lat/lng` (event) |
| Event building size | `MlhEvent.staffRequired`, attendee estimate, `leaguePriority` |
| Building style | per event or per league (a design choice, not data) |
| Aircraft livery | league colour of the coaCh's next event |
| Aircraft position | completed milestones ÷ total, along the home → event arc |
| Milestone nodes | `JOURNEY_CHECKLIST` in `packages/shared/src/journey.ts` |
| Journey stepper | `AllocationStage` in the same file |
| Level checklist | the allocation's checklist (Core, once it records it) |

## Agent checklist before opening a PR
- [ ] No hex literals or raw px outside `tokens.css`
- [ ] Semantic colors used per Rule 6; text contrast AA
- [ ] Interactive elements keyboard-focusable with visible focus ring
- [ ] Reduced-motion respected
- [ ] State shown with icon/text, not color alone
- [ ] Uses types from `@coach-quest/shared`

## References
- Map: https://www.reddit.com/r/MapPorn/comments/b3qqvd/complete_world_map_version_super_mario_world_style/ · https://www.mariowiki.com/Grand_World_Map
- Sprite language: two reference sheets were supplied by Ro on 2026-12-15 — a 3 × 3 grid of pixel gym buildings labelled by architectural style, and a sheet of ~18 pixel airliner liveries. Both are third-party art and are NOT committed; the section above describes what to reproduce, not what to copy.
- Profile: https://www.reddit.com/r/PokemonSwordAndShield/comments/huaz08/made_a_trainer_profile_template_for_my_dream_team/
