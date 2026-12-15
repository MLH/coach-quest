import { describe, expect, it } from "vitest";
import { PHOTO_MAX_BYTES, imageFileError } from "./image";

describe("imageFileError", () => {
  it("accepts a normal PNG or JPEG", () => {
    expect(imageFileError({ type: "image/png", size: 240_000 })).toBeNull();
    expect(imageFileError({ type: "image/jpeg", size: 1_500_000 })).toBeNull();
    expect(imageFileError({ type: "image/webp", size: 90_000 })).toBeNull();
  });

  it("rejects a missing file", () => {
    expect(imageFileError(null)).toBe("Choose an image file.");
    expect(imageFileError(undefined)).toBe("Choose an image file.");
  });

  it("rejects anything that is not an image", () => {
    expect(imageFileError({ type: "application/pdf", size: 1000 })).toBe("That file is not an image.");
    expect(imageFileError({ type: "", size: 0 })).toBe("That file is not an image.");
  });

  it("rejects SVG, which can carry script", () => {
    expect(imageFileError({ type: "image/svg+xml", size: 2000 })).toContain("SVG");
  });

  it("rejects images over the size cap", () => {
    expect(imageFileError({ type: "image/jpeg", size: PHOTO_MAX_BYTES + 1 })).toContain("6MB");
    expect(imageFileError({ type: "image/jpeg", size: PHOTO_MAX_BYTES })).toBeNull();
  });
});
