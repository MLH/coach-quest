/**
 * Hand-placed pixel decoration, in latitude/longitude, so the overworld reads as
 * a place rather than a green blob. Positions are approximate biome centres: the
 * point is that the Amazon has trees and the Himalaya has peaks, not that any
 * single sprite sits at a real coordinate.
 */
export type DecorKind = "tree" | "mountain";

export const MAP_DECOR: { lat: number; lon: number; kind: DecorKind }[] = [
  // Boreal forest and tundra scrub
  { lat: 62, lon: -105, kind: "tree" }, { lat: 58, lon: -90, kind: "tree" }, { lat: 55, lon: -70, kind: "tree" },
  { lat: 63, lon: -120, kind: "tree" }, { lat: 60, lon: 95, kind: "tree" }, { lat: 58, lon: 115, kind: "tree" },
  { lat: 64, lon: 30, kind: "tree" }, { lat: 61, lon: 55, kind: "tree" },
  // Temperate forest
  { lat: 45, lon: -78, kind: "tree" }, { lat: 38, lon: -84, kind: "tree" }, { lat: 47, lon: 8, kind: "tree" },
  { lat: 52, lon: 22, kind: "tree" }, { lat: 44, lon: 26, kind: "tree" }, { lat: 36, lon: 138, kind: "tree" },
  // Tropical forest
  { lat: -4, lon: -62, kind: "tree" }, { lat: -8, lon: -50, kind: "tree" }, { lat: 0, lon: 23, kind: "tree" },
  { lat: -6, lon: 20, kind: "tree" }, { lat: 4, lon: 106, kind: "tree" }, { lat: -4, lon: 138, kind: "tree" },
  { lat: 12, lon: 78, kind: "tree" }, { lat: 22, lon: 100, kind: "tree" },
  // Savanna and scrub
  { lat: -18, lon: 28, kind: "tree" }, { lat: -24, lon: 133, kind: "tree" }, { lat: -30, lon: 148, kind: "tree" },
  { lat: 14, lon: -14, kind: "tree" }, { lat: 30, lon: 70, kind: "tree" },
  // Mountain ranges
  { lat: 45, lon: -114, kind: "mountain" }, { lat: 34, lon: -107, kind: "mountain" }, { lat: 19, lon: -99, kind: "mountain" },
  { lat: -20, lon: -68, kind: "mountain" }, { lat: -40, lon: -71, kind: "mountain" }, { lat: 46, lon: 10, kind: "mountain" },
  { lat: 42, lon: 44, kind: "mountain" }, { lat: 33, lon: 80, kind: "mountain" }, { lat: 28, lon: 88, kind: "mountain" },
  { lat: 60, lon: 59, kind: "mountain" }, { lat: 10, lon: 39, kind: "mountain" }, { lat: 32, lon: -6, kind: "mountain" },
  { lat: -3, lon: 137, kind: "mountain" }, { lat: -42, lon: 172, kind: "mountain" }, { lat: 64, lon: -20, kind: "mountain" },
];

/**
 * Biome patches, as [north, south, west, east] boxes clipped to the land, so the
 * sand and ice follow the coastline instead of drawing rectangles over the sea.
 */
/** Sand as rough outlines rather than boxes, so a desert reads as a desert. */
export const SAND_SHAPES: [number, number][][] = [
  // Sahara and the Sahel
  [[32, -11], [31, 8], [29, 24], [26, 34], [20, 38], [16, 30], [15, 14], [18, -4], [24, -14], [30, -12]],
  // Arabian desert
  [[30, 35], [28, 47], [24, 56], [18, 53], [15, 44], [20, 37]],
  // Thar
  [[30, 68], [28, 74], [24, 73], [23, 68]],
  // Gobi and Taklamakan
  [[45, 92], [43, 104], [38, 108], [36, 99], [40, 90]],
  // Australian interior
  [[-19, 120], [-21, 134], [-26, 142], [-31, 145], [-33, 132], [-29, 120]],
  // Atacama and Patagonian steppe
  [[-17, -70], [-22, -69], [-26, -70], [-24, -67]],
  [[-38, -70], [-42, -66], [-47, -69], [-45, -72]],
  // US southwest and northern Mexico
  [[38, -118], [36, -109], [32, -109], [33, -117]],
];

export const ICE_BOXES: [number, number, number, number][] = [
  [84, 63, -60, -18], [80, 66, 60, 180], [78, 68, -180, -125],
];
