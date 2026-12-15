import { describe, expect, it } from "vitest";
import { MAP_HEIGHT, MAP_WIDTH, normalizeCountry, pointFor, project, regionForCountry } from "./geo";

describe("project", () => {
  it("puts the origin at the top-left and the antimeridian at the right edge", () => {
    expect(project(90, -180)).toEqual({ x: 0, y: 0 });
    expect(project(-90, 180)).toEqual({ x: MAP_WIDTH, y: MAP_HEIGHT });
  });

  it("centres the equator and the prime meridian", () => {
    const centre = project(0, 0);
    expect(centre.x).toBe(MAP_WIDTH / 2);
    expect(centre.y).toBe(MAP_HEIGHT / 2);
  });
});

describe("regionForCountry", () => {
  it("sorts the three staffing regions", () => {
    expect(regionForCountry("US")).toBe("north-america");
    expect(regionForCountry("ca")).toBe("north-america");
    expect(regionForCountry("MX")).toBe("north-america");
    expect(regionForCountry("GB")).toBe("europe");
    expect(regionForCountry("TR")).toBe("europe");
    expect(regionForCountry("IN")).toBe("apac");
    expect(regionForCountry("AU")).toBe("apac");
    expect(regionForCountry("JP")).toBe("apac");
  });

  it("falls back to the world view for anywhere else", () => {
    expect(regionForCountry("BR")).toBe("world");
    expect(regionForCountry("")).toBe("world");
  });
});

describe("pointFor", () => {
  it("uses the state for a US coaCh", () => {
    const point = pointFor("US", "NY");
    expect(point?.lat).toBeCloseTo(42.9, 1);
    expect(point?.lon).toBeCloseTo(-75.5, 1);
  });

  it("falls back to the country when the subdivision is unknown", () => {
    expect(pointFor("US", "ZZ")).toEqual({ lat: 39.5, lon: -98.4 });
  });

  it("returns nothing rather than inventing a position", () => {
    expect(pointFor("ZZ", "")).toBeNull();
  });
});

describe("normalizeCountry", () => {
  it("folds Zoho's country names onto ISO codes", () => {
    expect(normalizeCountry("USA")).toBe("US");
    expect(normalizeCountry("United States")).toBe("US");
    expect(normalizeCountry("United Kingdom")).toBe("GB");
    expect(normalizeCountry("us")).toBe("US");
  });

  it("leaves an unknown country alone rather than guessing", () => {
    expect(normalizeCountry("Atlantis")).toBe("ATLANTIS");
  });
});
