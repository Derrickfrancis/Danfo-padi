import { describe, expect, it } from "vitest";
import { fareForMinutes, rideMinutes } from "./fare-rule";

describe("fareForMinutes", () => {
  it("matches the two prices the rule is set from", () => {
    expect(fareForMinutes(5)).toBe(200);
    expect(fareForMinutes(16)).toBe(300); // Iyana Isolo to Oshodi
  });

  it("never goes below ₦200, even for very short rides or bad input", () => {
    expect(fareForMinutes(1)).toBe(200);
    expect(fareForMinutes(0)).toBe(200);
    expect(fareForMinutes(Number.NaN)).toBe(200);
  });

  it("grows with the minutes and is rounded to ₦50", () => {
    expect(fareForMinutes(10)).toBe(250);
    expect(fareForMinutes(22)).toBe(350);
    expect(fareForMinutes(27)).toBe(400);
    for (let minutes = 1; minutes < 60; minutes += 1) {
      expect(fareForMinutes(minutes) % 50).toBe(0);
      expect(fareForMinutes(minutes + 1)).toBeGreaterThanOrEqual(
        fareForMinutes(minutes),
      );
    }
  });
});

describe("rideMinutes", () => {
  it("turns Google's seconds into a short and a long ride time", () => {
    expect(rideMinutes(956)).toEqual({ min: 16, max: 24 });
    expect(rideMinutes(120)).toEqual({ min: 2, max: 4 });
    expect(rideMinutes(10)).toEqual({ min: 1, max: 3 });
  });
});
