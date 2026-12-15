// The map's sprites are pixel art, like the terrain they stand on: rows of cells
// in a small shared palette, drawn as flat rects with crisp edges. There are no
// outlines — form comes from a second tone one step darker — so a sprite reads as
// part of the ground rather than a sticker on top of it.

const PALETTE: Record<string, string> = {
  r: "var(--map-sprite-roof)",
  R: "var(--map-sprite-roof-dark)",
  c: "var(--map-sprite-cream)",
  C: "var(--map-sprite-cream-dark)",
  i: "var(--map-sprite-ink)",
  s: "var(--map-sand)",
  y: "var(--mlh-yellow)",
  p: "var(--map-cliff-dark)",
  o: "var(--map-rock-dark)",
  f: "currentColor",
};

export type SpriteRun = { x: number; y: number; width: number; fill: string };

export type Sprite = { width: number; height: number; runs: SpriteRun[] };

function sprite(rows: string[]): Sprite {
  const runs: SpriteRun[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const cell = row[x];
      let width = 1;
      while (x + width < row.length && row[x + width] === cell) width += 1;
      const fill = PALETTE[cell];
      if (fill) runs.push({ x, y, width, fill });
      x += width;
    }
  });
  return { width: Math.max(...rows.map((row) => row.length)), height: rows.length, runs };
}

// The destination: a venue with a pitched roof, lit windows, an open door and a
// pennant, on a strip of its own shadow.
export const VENUE_SPRITE = sprite([
  "..........p.............",
  "..........pyyyyy........",
  "..........pyyyy.........",
  "..........p.............",
  "..........p.............",
  "..........p.............",
  "...........rR...........",
  "..........rrRR..........",
  ".........rrrRRR.........",
  "........rrrrRRRR........",
  ".......rrrrrRRRRR.......",
  "......rrrrrrRRRRRR......",
  ".....rrrrrrrRRRRRRR.....",
  "....rrrrrrrrRRRRRRRR....",
  "...rrrrrrrrrRRRRRRRRR...",
  "..rrrrrrrrrrRRRRRRRRRR..",
  ".rrrrrrrrrrrRRRRRRRRRRR.",
  "...ccccccccccccccCCCC...",
  "...ccssssciiiisssCCCC...",
  "...ccssssciiiisssCCCC...",
  "...ccssssciiiisssCCCC...",
  "...ccccccciiiicccCCCC...",
  "...ccccccciiiicccCCCC...",
  "...ccccccciiiicccCCCC...",
  "...ccccccciiiicccCCCC...",
  "........................",
]);

// The coaCh in transit: an airliner seen from above, nose along +x, so its
// rotation is the heading along the route.
export const AIRLINER_SPRITE = sprite([
  "..........................",
  "..........................",
  "......cccc................",
  "......ccccc...............",
  "......cccccc..............",
  "......cccccc..............",
  ".......cccccc.............",
  ".......cccccc.............",
  ".cccc..ccccccc............",
  ".cccc...cCCCcc............",
  ".cccc...cCCCcc............",
  "..cccccccccccccccc........",
  "cccccccccccccccciiccc.....",
  "cccyyyyyyyyyyyyyiiccc.....",
  "cccccccccccccccciiccc.....",
  "..CCCCCCCCCCCCCCCC........",
  ".cccc...cCCCcc............",
  ".cccc...cccccc............",
  ".cccc..ccccccc............",
  ".......cccccc.............",
  ".......cccccc.............",
  "......cccccc..............",
  "......cccccc..............",
  "......ccccc...............",
  "......cccc................",
  "..........................",
]);

// A milestone signpost. The pennant is the sprite's only `currentColor` cell, so
// the milestone's state colours it.
export const SIGNPOST_SPRITE = sprite([
  "..pffff",
  "..pffff",
  "..pfff.",
  "..p....",
  "..p....",
  "..p....",
  "..p....",
  "..p....",
  "..p....",
  ".ooo...",
]);
