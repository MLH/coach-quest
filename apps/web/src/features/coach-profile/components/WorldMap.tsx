import { useMemo, useState } from "react";
import { MAP_HEIGHT, MAP_WIDTH, REGIONS, project, type RegionKey } from "../../../lib/geo";
import { ICE_PATH, LAND_PATH } from "../../../lib/worldLand";
import { ICE_BOXES, MAP_DECOR, SAND_SHAPES } from "../../../lib/mapDecor";

/** Ocean sparkles: a few white pixels so the sea is not a dead flat field. */
const SPARKLES: [number, number][] = [
  [-150, 20], [-140, -10], [-120, 35], [-90, 5], [-60, 25], [-40, -20], [-20, 10], [10, 40],
  [30, -30], [55, 5], [75, 30], [95, -25], [120, 10], [145, 35], [165, -15], [-100, -35],
];

/** A biome box as a map-space rect, drawn only where it overlaps land. */
function boxRect(north: number, south: number, west: number, east: number) {
  const topLeft = project(north, west);
  const bottomRight = project(south, east);
  return { x: topLeft.x, y: topLeft.y, width: bottomRight.x - topLeft.x, height: bottomRight.y - topLeft.y };
}

/** Levels and journeys share the map: a coaCh's home, or an event on their route. */
export type MapPinKind = "coach" | "event";

/** The node states the style guide defines, so an event pin can read as a level. */
export type MapNodeState = "locked" | "available" | "assigned" | "in-progress" | "cleared";

export interface MapPin {
  id: string;
  name: string;
  lat: number;
  lon: number;
  region: RegionKey;
  kind?: MapPinKind;
  state?: MapNodeState;
  /** The link holder, so their own pin reads differently from everyone else's. */
  mine?: boolean;
}

/** A leg of a journey: home to event, or event to event. */
export interface MapRoute {
  from: { lat: number; lon: number };
  to: { lat: number; lon: number };
  label?: string;
}

interface WorldMapProps {
  pins: MapPin[];
  routes?: MapRoute[];
  selectedId?: string;
  onSelect?: (id: string) => void;
}

/**
 * The overworld: real coastlines from Natural Earth, drawn as a raised plateau
 * under a darker edge, with the three staffing regions as zooms. Pins are real
 * DOM nodes so they can be focused and announced — the land is only a backdrop.
 */
export function WorldMap({ pins, routes = [], selectedId, onSelect }: WorldMapProps) {
  const [region, setRegion] = useState<RegionKey>("world");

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
        <defs>
          <pattern id="map-grass" width="9" height="9" patternUnits="userSpaceOnUse">
            <rect width="9" height="9" fill="var(--map-land)" />
            <path d="M9 0H0V9" fill="none" stroke="var(--map-land-dark)" strokeWidth="0.7" />
          </pattern>
          <clipPath id="map-land-clip">
            <path d={LAND_PATH} />
            <path d={ICE_PATH} />
          </clipPath>
          {/* The cliff band belongs in the water, never inside a fjord. */}
          <mask id="map-ocean-mask">
            <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="white" />
            <path d={LAND_PATH} fill="black" />
            <path d={ICE_PATH} fill="black" />
          </mask>
        </defs>

        <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="var(--map-ocean)" />
        {SPARKLES.map(([lon, lat]) => {
          const { x, y } = project(lat, lon);
          return <rect key={`s${lon}:${lat}`} x={x} y={y} width={2} height={2} fill="var(--mlh-white)" opacity={0.5} />;
        })}

        <g className="map__zoom" style={{ transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})` }}>
          {/* Raised plateau: the coastline copied down-right and masked to the
              sea, so a tan cliff hugs each coast from outside and never bleeds
              into a bay. The land then sits on top with a brown edge line. */}
          <g mask="url(#map-ocean-mask)">
            {/* Counter-scaled, so the cliff band keeps the same weight at every zoom. */}
            <g transform={`translate(${2 / zoom.scale} ${8 / zoom.scale})`}>
              <path d={LAND_PATH} fill="var(--map-cliff-dark)" />
              <path d={ICE_PATH} fill="var(--map-cliff-dark)" />
            </g>
            <g transform={`translate(${1 / zoom.scale} ${4 / zoom.scale})`}>
              <path d={LAND_PATH} fill="var(--map-cliff)" />
              <path d={ICE_PATH} fill="var(--map-cliff)" />
            </g>
          </g>
          <path d={LAND_PATH} fill="url(#map-grass)" stroke="var(--map-cliff-dark)" strokeWidth={1.1 / zoom.scale} />
          <path d={ICE_PATH} fill="var(--map-ice)" stroke="var(--map-cliff-dark)" strokeWidth={1.1 / zoom.scale} />

          {/* Sand and ice biomes, clipped to the coast so they never spill into the sea. */}
          <g clipPath="url(#map-land-clip)">
            {SAND_SHAPES.map((shape, index) => (
              <polygon
                key={`sand${index}`}
                points={shape
                  .map(([lat, lon]) => {
                    const point = project(lat, lon);
                    return `${point.x} ${point.y}`;
                  })
                  .join(" ")}
                fill="var(--map-sand)"
                stroke="var(--map-sand)"
                strokeWidth="4"
                strokeLinejoin="round"
              />
            ))}
            {ICE_BOXES.map((box, index) => (
              <rect key={`ice${index}`} {...boxRect(...box)} fill="var(--map-ice)" />
            ))}
          </g>

          {/* Pixel foliage and peaks, so each continent has its own character. */}
          {MAP_DECOR.map((item, index) => {
            const { x, y } = project(item.lat, item.lon);
            const scale = 2.6 / zoom.scale;
            if (item.kind === "mountain") {
              return (
                <g key={`d${index}`} transform={`translate(${x} ${y}) scale(${scale})`}>
                  <polygon points="-5,2.5 0,-5 5,2.5" fill="var(--map-mountain)" stroke="#5d6770" strokeWidth="0.8" />
                  <polygon points="-2,-1.6 0,-5 2,-1.6" fill="var(--map-snow-cap)" />
                </g>
              );
            }
            return (
              <g key={`d${index}`} transform={`translate(${x} ${y}) scale(${scale})`}>
                <rect x="-1" y="1" width="2" height="3" fill="var(--map-cliff-dark)" />
                <rect x="-3.2" y="-3" width="6.4" height="4.2" fill="var(--map-tree)" />
                <rect x="-2" y="-4.6" width="4" height="2" fill="var(--map-tree-light)" />
              </g>
            );
          })}

          {routes.map((route, index) => {
            const from = project(route.from.lat, route.from.lon);
            const to = project(route.to.lat, route.to.lon);
            return (
              <line
                key={`${route.label ?? "route"}-${index}`}
                className="map__route"
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                strokeWidth={1.6 / zoom.scale}
                strokeDasharray={`${4 / zoom.scale} ${3 / zoom.scale}`}
              />
            );
          })}

          {pins.map((pin) => {
            const { x, y } = project(pin.lat, pin.lon);
            const active = pin.id === selectedId;
            const state = pin.state ?? "available";
            return (
              <g
                key={pin.id}
                transform={`translate(${x} ${y})`}
                className={[
                  "map__pin",
                  `map__pin--${pin.kind ?? "coach"}`,
                  `map__pin--${state}`,
                  active ? "map__pin--active" : "",
                  pin.mine ? "map__pin--mine" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                role={onSelect ? "button" : "img"}
                tabIndex={onSelect ? 0 : undefined}
                aria-label={`${pin.name}${pin.kind === "event" ? `, ${state}` : ""}${pin.mine ? " (you)" : ""}`}
                onClick={() => onSelect?.(pin.id)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  onSelect?.(pin.id);
                }}
              >
                <title>{pin.name}</title>
                {pin.kind === "event" ? (
                  <rect x={-3.4} y={-3.4} width={6.8} height={6.8} />
                ) : (
                  <circle r={active ? 5 : 3.6} />
                )}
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
