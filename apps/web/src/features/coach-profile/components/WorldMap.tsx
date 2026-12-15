import { useMemo, useState } from "react";
import {
  ICE_BOXES,
  LAND_BOXES,
  MAP_HEIGHT,
  MAP_WIDTH,
  REGIONS,
  project,
  type RegionKey,
} from "../../../lib/geo";

export interface MapPin {
  id: string;
  name: string;
  lat: number;
  lon: number;
  region: RegionKey;
  /** The link holder, so their own pin reads differently from everyone else's. */
  mine?: boolean;
}

interface WorldMapProps {
  pins: MapPin[];
  selectedId?: string;
  onSelect?: (id: string) => void;
}

const TILE = 4;

/** One tile per land cell, deduped so overlapping boxes do not stack. */
function tiles(boxes: [number, number, number, number][]): { x: number; y: number }[] {
  const seen = new Set<string>();
  const out: { x: number; y: number }[] = [];
  for (const [north, south, west, east] of boxes) {
    const top = project(north, west);
    const bottom = project(south, east);
    for (let x = Math.floor(top.x / TILE) * TILE; x <= bottom.x; x += TILE) {
      for (let y = Math.floor(top.y / TILE) * TILE; y <= bottom.y; y += TILE) {
        const key = `${x}:${y}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ x, y });
      }
    }
  }
  return out;
}

/**
 * The overworld: a 16-bit world map whose continents are tiles, with the three
 * staffing regions as zooms. Pins are real DOM nodes so they can be focused and
 * announced, as the style guide asks — the land is only a background layer.
 */
export function WorldMap({ pins, selectedId, onSelect }: WorldMapProps) {
  const [region, setRegion] = useState<RegionKey>("world");

  const land = useMemo(() => tiles(LAND_BOXES), []);
  const ice = useMemo(() => tiles(ICE_BOXES), []);
  /** The south edge of each landmass, drawn darker so continents read as plateaus. */
  const cliffs = useMemo(() => {
    const filled = new Set(land.map((tile) => `${tile.x}:${tile.y}`));
    return land.filter((tile) => !filled.has(`${tile.x}:${tile.y + TILE}`));
  }, [land]);

  const zoom = useMemo(() => {
    const bounds = REGIONS.find((entry) => entry.key === region) ?? REGIONS[0];
    const topLeft = project(bounds.north, bounds.west);
    const bottomRight = project(bounds.south, bounds.east);
    const scale = Math.min(MAP_WIDTH / (bottomRight.x - topLeft.x), MAP_HEIGHT / (bottomRight.y - topLeft.y));
    return { scale, x: -topLeft.x * scale, y: -topLeft.y * scale };
  }, [region]);

  const counts = useMemo(() => {
    const tally: Record<string, number> = { world: 0, "north-america": 0, europe: 0, apac: 0 };
    for (const pin of pins) tally[pin.region] = (tally[pin.region] ?? 0) + 1;
    return tally;
  }, [pins]);

  return (
    <section className="card map" aria-label="coaCh map">
      <div className="map__head">
        <h2 className="card__title">COACH MAP</h2>
        <div className="chip-row">
          {REGIONS.map((entry) => (
            <button
              key={entry.key}
              type="button"
              className={`chip chip--button${region === entry.key ? " chip--on" : ""}`}
              aria-pressed={region === entry.key}
              onClick={() => setRegion(entry.key)}
            >
              {entry.label.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <svg
        className="map__canvas"
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-label={`World map, ${REGIONS.find((entry) => entry.key === region)?.label ?? "World"} view`}
      >
        <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="var(--map-ocean)" />
        <g className="map__zoom" style={{ transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})` }}>
          {cliffs.map((tile) => (
            <rect
              key={`c${tile.x}:${tile.y}`}
              x={tile.x}
              y={tile.y + TILE}
              width={TILE}
              height={TILE}
              fill="var(--map-cliff)"
            />
          ))}
          {land.map((tile) => (
            <rect key={`l${tile.x}:${tile.y}`} x={tile.x} y={tile.y} width={TILE} height={TILE} fill="var(--map-land)" />
          ))}
          {ice.map((tile) => (
            <rect key={`i${tile.x}:${tile.y}`} x={tile.x} y={tile.y} width={TILE} height={TILE} fill="var(--map-ice)" />
          ))}
          {pins.map((pin) => {
            const { x, y } = project(pin.lat, pin.lon);
            const active = pin.id === selectedId;
            return (
              <g
                key={pin.id}
                transform={`translate(${x} ${y})`}
                className={`map__pin${active ? " map__pin--active" : ""}${pin.mine ? " map__pin--mine" : ""}`}
                role={onSelect ? "button" : "img"}
                tabIndex={onSelect ? 0 : undefined}
                aria-label={`${pin.name}${pin.mine ? " (you)" : ""}`}
                onClick={() => onSelect?.(pin.id)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  onSelect?.(pin.id);
                }}
              >
                <title>{pin.name}</title>
                {/* Counter-scaled so a pin stays the same size in every zoom. */}
                <circle
                  r={(active ? 5 : 3.6) / zoom.scale}
                  strokeWidth={1.4 / zoom.scale}
                />
              </g>
            );
          })}
        </g>
      </svg>

      <p className="card__note">
        {pins.length} coaCh{pins.length === 1 ? "" : "es"} plotted · North America {counts["north-america"]} · Europe{" "}
        {counts.europe} · APAC {counts.apac}
        {counts.world > 0 ? ` · elsewhere ${counts.world}` : ""}
      </p>
    </section>
  );
}
