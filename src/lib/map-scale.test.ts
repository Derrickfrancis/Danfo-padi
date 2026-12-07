import { describe, expect, it } from "vitest";
import { metersPerPixel, pixelsToMeters } from "./map-scale";

describe("metersPerPixel", () => {
  it("halves with every zoom level, and shrinks away from the equator", () => {
    expect(metersPerPixel(0, 0)).toBeCloseTo(156_543.03392, 3);
    expect(metersPerPixel(1, 0)).toBeCloseTo(78_271.51696, 3);
    expect(metersPerPixel(10, 0)).toBeCloseTo(152.874, 2);
    expect(metersPerPixel(0, 60)).toBeCloseTo(78_271.51696, 2); // cos 60 degrees is one half
  });

  it("copes with impossible numbers instead of returning nonsense", () => {
    const sensible = metersPerPixel(14, 0);
    expect(metersPerPixel(Number.NaN, 0)).toBeCloseTo(sensible, 6);
    expect(Number.isFinite(metersPerPixel(14, Number.NaN))).toBe(true);
    expect(Number.isFinite(metersPerPixel(999, 999))).toBe(true);
    expect(metersPerPixel(14, 999)).toBeGreaterThan(0);
  });
});

describe("pixelsToMeters", () => {
  it("turns a dot size on the screen into a size on the ground", () => {
    // At street level in Lagos, 8 pixels is about 9.5 metres.
    expect(pixelsToMeters(8, 17, 6.53)).toBeCloseTo(9.49, 1);
    expect(pixelsToMeters(0, 17, 6.53)).toBe(0);
  });
});
