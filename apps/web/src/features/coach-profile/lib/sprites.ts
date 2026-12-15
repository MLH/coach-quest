// The map's sprites are pixel art, and they are pixel art on the same grid the
// map itself is drawn on: one cell of a sprite is `PIXEL` screen pixels, which is
// also the size of one pixel of the rasterized terrain. Everything on the map is
// therefore equally chunky, at every zoom.

/** Screen pixels per sprite cell, and per terrain pixel. */
export const PIXEL = 3;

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
  k: "var(--map-sprite-card)",
  K: "var(--map-sprite-card-dark)",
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

// The destination: the university hosting the event, with a wide facade, a
// raised pediment, lit bays and a stepped entrance.
export const VENUE_ROWS: string[] = [
  "..........RR..........",
  ".........rrrr.........",
  "......rrrrrrrrrr......",
  "......rrrrrrrrrr......",
  "......rrrrrrrrrr......",
  "rrrrrrRRRRRRRRRRrrrrrr",
  "rrrrrrrrrrrrrrrrrrrrrr",
  "RRRRRRRRRRRRRRRRRRRRRR",
  ".CccccCcccCcccCccCCCC.",
  ".CssccCssyyyycCssCCCC.",
  ".CssccCsCiiiiCCssCCCC.",
  ".CssccCsCiiiiCCssCCCC.",
  ".CssscCcCiiiiCCcCCCCC.",
  ".CssscCcCiiiiCCcCCCCC.",
  ".CssscCcCiiiiCCcCCCCC.",
  ".CccccCcCiiiiCCccCCCC.",
  ".CccccCcCiiiiCCccCCCC.",
  ".......CCCCCCCC.......",
  ".....CCCCCCCCCCCC.....",
  "...CCCCCCCCCCCCCCCC...",
  ".oooooooooooooooooooo.",
];

// The coaCh in transit: an airliner seen from above, nose along +x, so its
// rotation is the heading along the route.
export const AIRLINER_ROWS: string[] = [
  ".....cccc.............",
  ".....ccccc............",
  "ccc...ccccc...........",
  "ccc...cCCCcc..........",
  ".......CCC............",
  ".ccccccccccccccc......",
  "cccccccccccccciicc....",
  "cccyyyyyyyyyyyiiccc...",
  "cccccccCCCcccciicc....",
  "cccCCCcCCCccCCCC......",
  "ccc...ccccc...........",
  ".....ccccc............",
  ".....cccc.............",
];

// A milestone signpost. The pennant is the sprite's only `currentColor` cell, so
// the milestone's state colours it.
export const SIGNPOST_ROWS: string[] = [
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
];

// The event pack, travelling its own road to the event rather than with the coaCh.
export const PARCEL_ROWS: string[] = [
  "KKKKKyyKKKKK",
  "kkkkkyykkkkk",
  "kkkkkyykkkkk",
  "kkkkkyykkkkk",
  "kkkkkyykkkkk",
  "kkkkkyykkkkk",
  "kkkkkyykkkkk",
  "KKKKKKKKKKKK",
  ".oooooooooo.",
];

export const VENUE_SPRITE = sprite(VENUE_ROWS);
export const AIRLINER_SPRITE = sprite(AIRLINER_ROWS);
export const SIGNPOST_SPRITE = sprite(SIGNPOST_ROWS);
export const PARCEL_SPRITE = sprite(PARCEL_ROWS);
