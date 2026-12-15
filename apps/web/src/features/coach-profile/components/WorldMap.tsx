import { useMemo, useState } from "react";
import { MAP_HEIGHT, MAP_WIDTH, REGIONS, project, type RegionKey } from "../../../lib/geo";
import { ICE_PATH, LAND_PATH } from "../../../lib/worldLand";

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
        <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="var(--map-ocean)" />
        <g className="map__zoom" style={{ transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})` }}>
          {/* The plateau edge: the same coastline, pushed down and darkened. */}
          <g transform="translate(0 3)">
            <path d={LAND_PATH} fill="var(--map-cliff)" />
            <path d={ICE_PATH} fill="var(--map-cliff)" />
          </g>
          <path d={LAND_PATH} fill="var(--map-land)" />
          <path d={ICE_PATH} fill="var(--map-ice)" />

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
