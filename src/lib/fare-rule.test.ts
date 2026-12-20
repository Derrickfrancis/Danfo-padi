import { describe, expect, it } from "vitest";
import { fareForTrip, rideMinutes } from "./fare-rule";

describe("fareForTrip", () => {
  it("matches the prices riders gave us", () => {
    expect(fareForTrip({ km: 4.6, minutes: 11 })).toEqual({ min: 300, max: 300 }); // Iyana Isolo to Cele
    expect(fareForTrip({ km: 5.2, minutes: 13 })).toEqual({ min: 300, max: 300 }); // to Oshodi
    expect(fareForTrip({ km: 11.5, minutes: 18 })).toEqual({ min: 400, max: 500 }); // to Mile 2
  });

  it("charges ₦200 for a 3 to 5 minute ride, and never less, even for bad input", () => {
    expect(fareForTrip({ km: 1.2, minutes: 3 })).toEqual({ min: 200, max: 200 });
    expect(fareForTrip({ km: 3, minutes: 5 })).toEqual({ min: 200, max: 200 });
    expect(fareForTrip({ km: 0.5, minutes: 8 })).toEqual({ min: 200, max: 200 });
    expect(fareForTrip({ km: Number.NaN, minutes: 10 })).toEqual({ min: 200, max: 200 });
  });

  it("grows with the distance, is rounded to ₦50, and becomes a range from about ₦400", () => {
    expect(fareForTrip({ km: 3, minutes: 8 })).toEqual({ min: 250, max: 250 });
    expect(fareForTrip({ km: 15, minutes: 25 })).toEqual({ min: 500, max: 600 });
    let last = 0;
    for (let km = 2; km < 30; km += 0.5) {
      const fare = fareForTrip({ km, minutes: 10 });
      expect(fare.min % 50).toBe(0);
      expect(fare.max % 50).toBe(0);
      expect(fare.max - fare.min).toBeLessThanOrEqual(100);
      expect(fare.min).toBeGreaterThanOrEqual(last - 50);
      last = fare.min;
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
