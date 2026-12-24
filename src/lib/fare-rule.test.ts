import { describe, expect, it } from "vitest";
import { FARE_RULES, fareForTrip, rideMinutes } from "./fare-rule";

const { expressway, inner } = FARE_RULES;

describe("fareForTrip", () => {
  it("matches the expressway prices riders gave us", () => {
    expect(fareForTrip({ km: 4.6, minutes: 11 }, expressway)).toEqual({ min: 300, max: 300 }); // Iyana Isolo to Cele
    expect(fareForTrip({ km: 5.2, minutes: 13 }, expressway)).toEqual({ min: 300, max: 300 }); // to Oshodi
    expect(fareForTrip({ km: 11.5, minutes: 18 }, expressway)).toEqual({ min: 400, max: 500 }); // to Mile 2
    expect(fareForTrip({ km: 16.6, minutes: 28 }, expressway)).toEqual({ min: 700, max: 800 }); // Oshodi to Mile 2
  });

  it("comes close to the inner-road prices riders gave us", () => {
    expect(fareForTrip({ km: 3.1, minutes: 8 }, inner)).toEqual({ min: 250, max: 250 }); // Jakande Gate to Ejigbo, ₦200
    expect(fareForTrip({ km: 3.7, minutes: 11 }, inner)).toEqual({ min: 300, max: 300 }); // to Cele-Egbe, ₦200-400
    expect(fareForTrip({ km: 5.5, minutes: 15 }, inner)).toEqual({ min: 400, max: 500 }); // Ejigbo to Isolo market
    expect(fareForTrip({ km: 8, minutes: 26 }, inner)).toEqual({ min: 600, max: 700 }); // Isolo market / College to Ikotun
  });

  it("charges more for a kilometre of inner road than of expressway", () => {
    expect(fareForTrip({ km: 8, minutes: 20 }, inner).min).toBeGreaterThan(
      fareForTrip({ km: 8, minutes: 20 }, expressway).min,
    );
  });

  it("uses the inner-road rule when none is named", () => {
    expect(fareForTrip({ km: 5.5, minutes: 15 })).toEqual(fareForTrip({ km: 5.5, minutes: 15 }, inner));
  });

  for (const [road, rule] of Object.entries(FARE_RULES)) {
    it(`${road}: charges ₦200 for a 3 to 5 minute ride, and never less, even for bad input`, () => {
      expect(fareForTrip({ km: 1.2, minutes: 3 }, rule)).toEqual({ min: 200, max: 200 });
      expect(fareForTrip({ km: 3, minutes: 5 }, rule)).toEqual({ min: 200, max: 200 });
      expect(fareForTrip({ km: 0.5, minutes: 8 }, rule)).toEqual({ min: 200, max: 200 });
      expect(fareForTrip({ km: Number.NaN, minutes: 10 }, rule)).toEqual({ min: 200, max: 200 });
    });

    it(`${road}: grows with the distance, is rounded to ₦50, and becomes a range from about ₦400`, () => {
      let last = 0;
      for (let km = 2; km < 30; km += 0.5) {
        const fare = fareForTrip({ km, minutes: 10 }, rule);
        expect(fare.min % 50).toBe(0);
        expect(fare.max % 50).toBe(0);
        expect(fare.max - fare.min).toBeLessThanOrEqual(100);
        expect(fare.min).toBeGreaterThanOrEqual(last - 50);
        last = fare.min;
      }
    });
  }
});

describe("rideMinutes", () => {
  it("turns Google's seconds into a short and a long ride time", () => {
    expect(rideMinutes(956)).toEqual({ min: 16, max: 24 });
    expect(rideMinutes(120)).toEqual({ min: 2, max: 4 });
    expect(rideMinutes(10)).toEqual({ min: 1, max: 3 });
  });
});
