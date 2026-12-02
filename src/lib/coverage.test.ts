import { describe, expect, it } from "vitest";
import stopsJson from "./fixtures/sample/stops.json";
import type { Stop } from "./domain";
import { describeNoRoutes, nearestStop, roughDistance } from "./coverage";

const stops = stopsJson as Stop[];
const ishaga = { lat: 6.533, lng: 3.329 };
const hospital = { lat: 6.53, lng: 3.379 };
const farAway = { lat: 6.7, lng: 3.5 }; // inside Lagos, but a long way from every stop

describe("nearestStop", () => {
  it("finds the closest stop however far away it is", () => {
    expect(nearestStop(ishaga, stops)?.stop.id).toBe("stop_ishaga");
    expect(nearestStop(ishaga, stops)?.meters).toBe(0);
    expect(nearestStop(farAway, stops)?.stop.id).toBe("stop_palmgrove");
    expect(nearestStop(farAway, stops)?.meters).toBeGreaterThan(10_000);
  });

  it("returns nothing when there are no stops", () => {
    expect(nearestStop(ishaga, [])).toBeNull();
  });
});

describe("roughDistance", () => {
  it("rounds in a way that suits how exact the numbers really are", () => {
    expect(roughDistance(3)).toBe("10 m");
    expect(roughDistance(42)).toBe("40 m");
    expect(roughDistance(640)).toBe("650 m");
    expect(roughDistance(1230)).toBe("1.2 km");
    expect(roughDistance(19_800)).toBe("19.8 km");
  });
});

describe("describeNoRoutes", () => {
  it("names the nearest stop and says how far it is when the start is outside what we cover", () => {
    const message = describeNoRoutes(stops, farAway, hospital);
    expect(message).toContain(
      "The nearest stop to your start is Palmgrove, about ",
    );
    expect(message).toContain(" km away.");
    expect(message).toContain("We only cover a few areas so far.");
    expect(message).not.toContain("your destination");
  });

  it("does the same for a destination that is outside what we cover", () => {
    const message = describeNoRoutes(stops, ishaga, farAway);
    expect(message).toContain(
      "The nearest stop to your destination is Palmgrove",
    );
    expect(message).not.toContain("your start");
  });

  it("explains both ends when both are outside", () => {
    const message = describeNoRoutes(stops, farAway, { lat: 6.75, lng: 3.55 });
    expect(message).toContain("your start");
    expect(message).toContain("your destination");
  });

  it("says no ride connects them when both places have stops nearby", () => {
    // Palmgrove and Oshodi third lane both have stops, but no ride joins them in the sample data.
    const palmgrove = { lat: 6.546, lng: 3.368 };
    const thirdLane = { lat: 6.555, lng: 3.348 };
    expect(describeNoRoutes(stops, palmgrove, thirdLane)).toBe(
      "We know stops near both places, but no ride connects them yet.",
    );
  });

  it("copes with there being no stops at all", () => {
    expect(describeNoRoutes([], ishaga, hospital)).toBe(
      "We do not have any stops yet.",
    );
  });
});
