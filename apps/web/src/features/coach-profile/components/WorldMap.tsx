import { useEffect, useMemo, useRef, useState } from "react";
import { MAP_HEIGHT, MAP_WIDTH, REGIONS, project, type RegionKey } from "../../../lib/geo";
import { ICE_PATH, LAND_PATH } from "../../../lib/worldLand";
import { ICE_BOXES, MAP_DECOR, SAND_SHAPES } from "../../../lib/mapDecor";
import {
  AIRLINER_SPRITE,
  PARCEL_SPRITE,
  PIXEL,
  SIGNPOST_SPRITE,
  VENUE_SPRITE,
  type Sprite,
} from "../lib/sprites";

/** Ocean sparkles: a few white pixels so the sea is not a dead flat field. */
const SPARKLES: [number, number][] = [
  [-150, 20], [-140, -10], [-120, 35], [-90, 5], [-60, 25], [-40, -20], [-20, 10], [10, 40],
  [30, -30], [55, 5], [75, 30], [95, -25], [120, 10], [145, 35], [165, -15], [-100, -35],
];

/** Where the event pack ships from: MLH's store in New York. */
const STORE = { lat: 40.7128, lon: -74.006 };

/** The colours the terrain paints with, so a raster copy needs no stylesheet. */
const TERRAIN_TOKENS = [
  "--map-ocean",
  "--map-land",
  "--map-land-dark",
  "--map-land-light",
  "--map-canopy",
  "--map-canopy-light",
  "--map-rock",
  "--map-rock-dark",
  "--map-cliff",
  "--map-cliff-dark",
  "--map-sand",
  "--map-ice",
  "--map-tree",
  "--map-tree-light",
  "--map-mountain",
  "--map-snow-cap",
  "--mlh-white",
  "--mlh-grey-25",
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

/** The event pack's own road, kept separate from the coaCh's, to the same venue. */
export interface PackJourney {
  /** How far the parcel has got, 0 to 1. */
  progress: number;
  status: string;
}

/**
 * A coaCh's journey to one event: the line from home to the venue, the task
 * nodes along it, and the sprite that walks them as they are ticked off.
 */
export interface JourneyData {
  from: { lat: number; lon: number };
  to: { lat: number; lon: number };
  /** In order; the sprite stands on the last completed one. */
  milestones: { key: string; label: string; done: boolean }[];
  destination: string;
  /** Equipment for the same event, shipping by its own road. */
  pack?: PackJourney | null;
}

interface WorldMapProps {
  pins: MapPin[];
  routes?: MapRoute[];
  journey?: JourneyData | null;
  selectedId?: string;
  onSelect?: (id: string) => void;
}

/**
 * The overworld's ground: ocean, coastlines, biomes and foliage, drawn at map
 * coordinates. It is rasterized to the pixel grid before it is shown, so nothing
 * on the map is smoother than the sprites standing on it.
 */
function TerrainGraphic({ zoomScale }: { zoomScale: number }) {
  return (
    <>
      <defs>
        {/* Terrain texture: a mottled tile rather than a grid, so land reads as
            ground with vegetation instead of graph paper. */}
        <pattern id="map-grass" width="26" height="26" patternUnits="userSpaceOnUse">
          <rect width="26" height="26" fill="var(--map-land)" />
          <rect x="3" y="4" width="9" height="7" rx="3" fill="var(--map-land-light)" opacity="0.7" />
          <rect x="15" y="14" width="8" height="6" rx="3" fill="var(--map-land-dark)" opacity="0.35" />
          <rect x="5" y="17" width="4" height="3" rx="1.5" fill="var(--map-land-light)" opacity="0.5" />
          <rect x="19" y="4" width="3" height="2" rx="1" fill="var(--map-land-dark)" opacity="0.4" />
          <rect x="11" y="9" width="2" height="2" fill="var(--map-land-dark)" opacity="0.5" />
          <rect x="21" y="21" width="2" height="2" fill="var(--map-land-light)" opacity="0.6" />
        </pattern>
        <pattern id="map-sand-texture" width="18" height="18" patternUnits="userSpaceOnUse">
          <rect width="18" height="18" fill="var(--map-sand)" />
          <rect x="2" y="3" width="5" height="4" rx="2" fill="var(--map-cliff)" opacity="0.35" />
          <rect x="11" y="11" width="4" height="3" rx="1.5" fill="var(--map-cliff-dark)" opacity="0.25" />
          <rect x="7" y="13" width="2" height="2" fill="var(--map-cliff)" opacity="0.4" />
        </pattern>
        <pattern id="map-ice-texture" width="20" height="20" patternUnits="userSpaceOnUse">
          <rect width="20" height="20" fill="var(--map-ice)" />
          <rect x="3" y="6" width="6" height="4" rx="2" fill="var(--mlh-white)" opacity="0.8" />
          <rect x="13" y="14" width="4" height="3" rx="1.5" fill="var(--mlh-grey-25)" opacity="0.5" />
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

      {/* Raised plateau: the coastline copied down-right and masked to the
          sea, so a tan cliff hugs each coast from outside and never bleeds
          into a bay. The land then sits on top with a brown edge line. */}
      <g mask="url(#map-ocean-mask)">
        {/* Counter-scaled, so the cliff band keeps the same weight at every zoom. */}
        <g transform={`translate(${2 / zoomScale} ${8 / zoomScale})`}>
          <path d={LAND_PATH} fill="var(--map-cliff-dark)" />
          <path d={ICE_PATH} fill="var(--map-cliff-dark)" />
        </g>
        <g transform={`translate(${1 / zoomScale} ${4 / zoomScale})`}>
          <path d={LAND_PATH} fill="var(--map-cliff)" />
          <path d={ICE_PATH} fill="var(--map-cliff)" />
        </g>
      </g>
      <path d={LAND_PATH} fill="url(#map-grass)" stroke="var(--map-cliff-dark)" strokeWidth={1.1 / zoomScale} />
      <path d={ICE_PATH} fill="var(--map-ice)" stroke="var(--map-cliff-dark)" strokeWidth={1.1 / zoomScale} />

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
            fill="url(#map-sand-texture)"
            stroke="var(--map-sand)"
            strokeWidth="4"
            strokeLinejoin="round"
          />
        ))}
        {ICE_BOXES.map((box, index) => (
          <rect key={`ice${index}`} {...boxRect(...box)} fill="url(#map-ice-texture)" />
        ))}
      </g>

      {/* Pixel foliage and peaks, so each continent has its own character. */}
      {MAP_DECOR.map((item, index) => {
        const { x, y } = project(item.lat, item.lon);
        const scale = 2.6 / zoomScale;
        if (item.kind === "mountain") {
          return (
            <g key={`d${index}`} transform={`translate(${x} ${y}) scale(${scale})`}>
              <ellipse cx="0" cy="4" rx="7" ry="2" fill="var(--map-rock-dark)" opacity="0.45" />
              <polygon points="-6,3 0,-6 6,3" fill="var(--map-rock)" stroke="var(--map-rock-dark)" strokeWidth="0.8" />
              <polygon points="-3,-1 0,-6 3,-1" fill="var(--map-mountain)" opacity="0.55" />
              <polygon points="-1.6,-2.6 0,-6 1.6,-2.6" fill="var(--map-snow-cap)" />
            </g>
          );
        }
        // A wood: overlapping canopies with a darker bed, as the reference does.
        return (
          <g key={`d${index}`} transform={`translate(${x} ${y}) scale(${scale})`}>
            <ellipse cx="0" cy="3.4" rx="8" ry="2.6" fill="var(--map-canopy)" opacity="0.35" />
            <circle cx="-3.4" cy="0.6" r="3.4" fill="var(--map-canopy)" />
            <circle cx="2.6" cy="1.2" r="3.8" fill="var(--map-canopy)" />
            <circle cx="-0.4" cy="-2.4" r="3.2" fill="var(--map-canopy-light)" />
            <circle cx="-2.2" cy="-1" r="1.6" fill="var(--map-canopy-light)" opacity="0.8" />
            <circle cx="2" cy="-1.4" r="1.4" fill="var(--map-canopy-light)" opacity="0.65" />
          </g>
        );
      })}
    </>
  );
}

/**
 * Rasterizes the ground to a grid whose cells are `PIXEL` screen pixels wide, and
 * returns it as an image the map draws in place of the vectors. Nearest-neighbour
 * sampling is what makes the coastlines step: at every zoom the ground has the
 * same pixel size as the sprites, and there is no smoothing anywhere.
 */
function useTerrainRaster(zoomScale: number) {
  const source = useRef<SVGSVGElement | null>(null);
  const [raster, setRaster] = useState<string | null>(null);

  useEffect(() => {
    const node = source.current;
    if (!node) return;
    const columns = Math.max(2, Math.round((MAP_WIDTH * zoomScale) / PIXEL));
    const rows = Math.max(2, Math.round((MAP_HEIGHT * zoomScale) / PIXEL));
    const root = getComputedStyle(document.documentElement);
    const colours = TERRAIN_TOKENS.map((token) => `${token}:${root.getPropertyValue(token).trim()}`).join(";");

    const clone = node.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", String(columns));
    clone.setAttribute("height", String(rows));
    clone.setAttribute("viewBox", `0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`);
    const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
    style.textContent = `:root{${colours}}`;
    clone.insertBefore(style, clone.firstChild);

    const image = new Image();
    let cancelled = false;
    image.onload = () => {
      if (cancelled) return;
      const canvas = document.createElement("canvas");
      canvas.width = columns;
      canvas.height = rows;
      const context = canvas.getContext("2d");
      if (!context) return;
      context.imageSmoothingEnabled = false;
      context.drawImage(image, 0, 0, columns, rows);
      setRaster(canvas.toDataURL());
    };
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;

    return () => {
      cancelled = true;
    };
  }, [zoomScale]);

  return [source, raster] as const;
}

/** Pixel art, drawn a row of rects at a time with snapped edges. */
function SpriteArt({ sprite }: { sprite: Sprite }) {
  return (
    <g
      shapeRendering="crispEdges"
      transform={`translate(${(-sprite.width * PIXEL) / 2} ${(-sprite.height * PIXEL) / 2}) scale(${PIXEL})`}
    >
      {sprite.runs.map((run) => (
        <rect key={`${run.x}:${run.y}`} x={run.x} y={run.y} width={run.width} height={1} fill={run.fill} />
      ))}
    </g>
  );
}

/** A sprite scaled so one of its cells is always `PIXEL` pixels on screen. */
function spriteScale(zoomScale: number) {
  return 1 / zoomScale;
}

/**
 * The overworld: real coastlines from Natural Earth, drawn as a raised plateau
 * under a darker edge, with the three staffing regions as zooms. Pins are real
 * DOM nodes so they can be focused and announced — the land is only a backdrop.
 */
export function WorldMap({ pins, routes = [], journey = null, selectedId, onSelect }: WorldMapProps) {
  const [region, setRegion] = useState<RegionKey>("world");

  const zoom = useMemo(() => {
    const bounds = REGIONS.find((entry) => entry.key === region) ?? REGIONS[0];
    const topLeft = project(bounds.north, bounds.west);
    const bottomRight = project(bounds.south, bounds.east);
    const scale = Math.min(MAP_WIDTH / (bottomRight.x - topLeft.x), MAP_HEIGHT / (bottomRight.y - topLeft.y));
    return { scale, x: -topLeft.x * scale, y: -topLeft.y * scale };
  }, [region]);

  const [terrainSource, terrain] = useTerrainRaster(zoom.scale);

  /**
   * The journey is a quadratic arc, not a straight line, so the milestone nodes
   * have somewhere to sit and the route reads as travel rather than a vector.
   * The aircraft stands on a milestone, not between them: it steps from flag to
   * flag as each task closes.
   */
  const line = useMemo(() => {
    if (!journey) return null;
    const from = project(journey.from.lat, journey.from.lon);
    const to = project(journey.to.lat, journey.to.lon);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const control = { x: (from.x + to.x) / 2 - dy * 0.16, y: (from.y + to.y) / 2 + dx * 0.16 };
    const pointAt = (t: number) => {
      const rest = 1 - t;
      return {
        x: rest * rest * from.x + 2 * rest * t * control.x + t * t * to.x,
        y: rest * rest * from.y + 2 * rest * t * control.y + t * t * to.y,
      };
    };
    const steps = journey.milestones.length;
    const nodes = journey.milestones.map((milestone, index) => ({
      ...milestone,
      at: pointAt((index + 1) / (steps + 1)),
    }));
    const done = journey.milestones.filter((milestone) => milestone.done).length;
    const here = done === 0 ? from : nodes[done - 1].at;
    const next = done >= nodes.length ? to : nodes[done].at;
    return {
      path: `M${from.x} ${from.y}Q${control.x} ${control.y} ${to.x} ${to.y}`,
      from,
      to,
      nodes,
      traveller: here,
      /** Which way the plane points: from the flag it stands on to the next one. */
      heading: (Math.atan2(next.y - here.y, next.x - here.x) * 180) / Math.PI,
      done,
    };
  }, [journey]);

  /** The event pack's road: its own arc, bowed the other way, so the two never tangle. */
  const packLine = useMemo(() => {
    const pack = journey?.pack;
    if (!journey || !pack) return null;
    const from = project(STORE.lat, STORE.lon);
    const to = project(journey.to.lat, journey.to.lon);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const control = { x: (from.x + to.x) / 2 + dy * 0.28, y: (from.y + to.y) / 2 - dx * 0.28 };
    const pointAt = (t: number) => {
      const rest = 1 - t;
      return {
        x: rest * rest * from.x + 2 * rest * t * control.x + t * t * to.x,
        y: rest * rest * from.y + 2 * rest * t * control.y + t * t * to.y,
      };
    };
    return {
      path: `M${from.x} ${from.y}Q${control.x} ${control.y} ${to.x} ${to.y}`,
      at: pointAt(pack.progress),
      status: pack.status,
    };
  }, [journey]);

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

      {/* The ground is drawn here, off-screen, and rasterized to the pixel grid. */}
      <svg ref={terrainSource} className="map__source" aria-hidden focusable="false">
        <TerrainGraphic zoomScale={zoom.scale} />
      </svg>

      <svg
        className="map__canvas"
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-label={`World map, ${REGIONS.find((entry) => entry.key === region)?.label ?? "World"} view`}
      >
        <g className="map__zoom" style={{ transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})` }}>
          {terrain ? (
            <image
              className="map__terrain"
              href={terrain}
              x={0}
              y={0}
              width={MAP_WIDTH}
              height={MAP_HEIGHT}
              preserveAspectRatio="none"
            />
          ) : (
            <TerrainGraphic zoomScale={zoom.scale} />
          )}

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

          {packLine ? (
            <g className="map__pack">
              <path
                className="map__pack-line"
                d={packLine.path}
                fill="none"
                strokeWidth={1.4 / zoom.scale}
                strokeDasharray={`${2 / zoom.scale} ${5 / zoom.scale}`}
              />
              <g transform={`translate(${packLine.at.x} ${packLine.at.y}) scale(${spriteScale(zoom.scale)})`}>
                <title>{`Event pack: ${packLine.status}`}</title>
                <SpriteArt sprite={PARCEL_SPRITE} />
              </g>
            </g>
          ) : null}

          {line && journey ? (
            <g className="map__journey">
              <path
                className="map__journey-line"
                d={line.path}
                fill="none"
                strokeWidth={1.6 / zoom.scale}
                strokeDasharray={`${5 / zoom.scale} ${4 / zoom.scale}`}
              />
              {line.nodes.map((node, index) => (
                <g
                  key={node.key}
                  transform={`translate(${node.at.x} ${node.at.y}) scale(${spriteScale(zoom.scale)})`}
                  className={`map__milestone${node.done ? " map__milestone--done" : ""}${
                    !node.done && index === line.done ? " map__milestone--next" : ""
                  }`}
                >
                  <title>{`${index + 1}. ${node.label}${node.done ? " (done)" : ""}`}</title>
                  <SpriteArt sprite={SIGNPOST_SPRITE} />
                </g>
              ))}

              {/* The destination: the university hosting the event. */}
              <g
                className="map__school"
                transform={`translate(${line.to.x} ${line.to.y}) scale(${spriteScale(zoom.scale)})`}
              >
                <title>{journey.destination}</title>
                <SpriteArt sprite={VENUE_SPRITE} />
              </g>

              {/* The coaCh themselves: a shadow on the ground, then the aircraft
                  above it, pointing at the flag they are flying to next. */}
              <ellipse
                className="map__traveller-shadow"
                cx={line.traveller.x}
                cy={line.traveller.y + 18 / zoom.scale}
                rx={20 / zoom.scale}
                ry={6 / zoom.scale}
              />
              <g
                className="map__traveller"
                transform={`translate(${line.traveller.x} ${line.traveller.y}) rotate(${line.heading}) translate(0 ${-14 / zoom.scale}) scale(${spriteScale(zoom.scale)})`}
                style={{ transition: "transform 600ms ease" }}
              >
                <title>{`${journey.destination}: ${line.done} of ${journey.milestones.length} tasks done`}</title>
                <g className="map__plane-bob" aria-hidden>
                  <SpriteArt sprite={AIRLINER_SPRITE} />
                </g>
              </g>
            </g>
          ) : null}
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
