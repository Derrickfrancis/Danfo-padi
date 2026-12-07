import { describe, expect, it } from "vitest";
import routesJson from "./fixtures/sample/routes.json";
import routeStopsJson from "./fixtures/sample/route-stops.json";
import segmentsJson from "./fixtures/sample/segments.json";
import stopsJson from "./fixtures/sample/stops.json";
import { NetworkSchema } from "./domain";
import {
  buildNavigationSteps,
  nextStepIndex,
  previousStepIndex,
} from "./navigation-steps";
import { searchTrips } from "./search";

const network = NetworkSchema.parse({
  stops: stopsJson,
  routes: routesJson,
  route_stops: routeStopsJson,
  segments: segmentsJson,
});
const stopById = (id: string) => network.stops.find((stop) => stop.id === id);

const ishaga = { lat: 6.533, lng: 3.329 };
const hospital = { lat: 6.53, lng: 3.379 };

// The trip that ends with a given leg, so these tests do not depend on how trips are ranked.
function tripEndingWith(trips: ReturnType<typeof searchTrips>, legId: string) {
  const found = trips.find((trip) => trip.journey.legs.at(-1)?.id === legId);
  if (!found) throw new Error(`No trip ends with ${legId}`);
  return found;
}

describe("buildNavigationSteps", () => {
  const viaMushin = tripEndingWith(
    searchTrips(network, ishaga, hospital),
    "seg_walk_onipan_hospital",
  );

  it("gives one step for each ride and walk, then a last one for arriving", () => {
    const steps = buildNavigationSteps(viaMushin, stopById, hospital);
    expect(steps.map((step) => step.kind)).toEqual([
      "ride",
      "ride",
      "walk",
      "arrive",
    ]);
    expect(steps.map((step) => step.title)).toEqual([
      "Keke to Mushin",
      "Bus to Onipan",
      "Walk to National Orthopaedic Hospital",
      "You have arrived",
    ]);
    expect(steps.map((step) => step.tag)).toEqual([
      "KEKE",
      "BUS",
      "WALK",
      "DONE",
    ]);
  });

  it("says where to board, what it costs, how long it takes, and how long the wait may be", () => {
    const [keke] = buildNavigationSteps(viaMushin, stopById, hospital);
    expect(keke.detail).toContain("Board at Ishaga bus stop.");
    expect(keke.facts).toContain("15\u201325 min on board");
    expect(keke.facts).toContain("\u20A6300\u2013500 est.");
    expect(keke.facts).toContain("Waiting: about 3\u201310 min");
  });

  it("uses the data's own words for a walk, and only repeats a ride's description when it adds something", () => {
    const steps = buildNavigationSteps(viaMushin, stopById, hospital);
    expect(steps[2].detail).toBe("Take the bridge, walk to the hospital");
    // "Ishaga to Mushin (keke or korope)" says more than "A to B", so it is kept, with a full stop.
    expect(steps[0].detail).toBe(
      "Board at Ishaga bus stop. Ishaga to Mushin (keke or korope).",
    );
    // "Mushin to Onipan" only restates the two stops, so it is left out.
    expect(steps[1].detail).toBe("Board at Mushin.");
  });

  it("ends with the total fare and time", () => {
    const steps = buildNavigationSteps(viaMushin, stopById, hospital);
    const arrived = steps.at(-1);
    expect(arrived?.facts).toEqual([
      "Total fare \u20A6600\u2013900 est.",
      "Trip time 51\u201395 min",
    ]);
  });

  it("starts with a walk when the person is not at the stop, and ends with one when the destination is a little further", () => {
    const farStart = { lat: 6.5366, lng: 3.329 }; // about 400 m north of Ishaga
    const farEnd = { lat: 6.5305, lng: 3.379 }; // about 55 m north of the hospital
    const trip = tripEndingWith(
      searchTrips(network, farStart, farEnd, { maxWalkMeters: 600 }),
      "seg_walk_onipan_hospital",
    );
    const steps = buildNavigationSteps(trip, stopById, farEnd);

    expect(steps[0].title).toBe("Walk to Ishaga bus stop");
    expect(steps[0].detail).toBe("It is about 400 m from where you are.");
    expect(steps[0].facts).toEqual(["About 7 min"]);

    const beforeLast = steps.at(-2);
    expect(beforeLast?.title).toBe("Walk to your destination");
    expect(beforeLast?.detail).toContain("National Orthopaedic Hospital");
  });

  it("copes with a stop it cannot find instead of failing", () => {
    const steps = buildNavigationSteps(viaMushin, () => undefined, hospital);
    expect(steps[0].title).toBe("Keke to the next stop");
    expect(steps[0].target).toBeNull();
    expect(steps.at(-1)?.kind).toBe("arrive");
  });

  it("says where each step ends, so the phone can tell when you have got there", () => {
    const steps = buildNavigationSteps(viaMushin, stopById, hospital);
    expect(steps[0].target).toEqual({ name: "Mushin", lat: 6.534, lng: 3.352 });
    expect(steps[1].target).toEqual({ name: "Onipan", lat: 6.536, lng: 3.377 });
    expect(steps[2].target).toEqual({
      name: "National Orthopaedic Hospital",
      lat: 6.53,
      lng: 3.379,
    });
    expect(steps[3].target).toBeNull(); // nothing more to reach once you have arrived

    // A walk to the first stop ends at that stop, and a walk to the destination ends at the destination.
    const farStart = { lat: 6.5366, lng: 3.329 };
    const farEnd = { lat: 6.5305, lng: 3.379 };
    const trip = tripEndingWith(
      searchTrips(network, farStart, farEnd, { maxWalkMeters: 600 }),
      "seg_walk_onipan_hospital",
    );
    const long = buildNavigationSteps(trip, stopById, farEnd);
    expect(long[0].target).toEqual({
      name: "Ishaga bus stop",
      lat: 6.533,
      lng: 3.329,
    });
    expect(long.at(-2)?.target).toEqual({
      name: "your destination",
      lat: 6.5305,
      lng: 3.379,
    });
  });

  it("does not repeat an identical direction to the same physical stop", () => {
    const [firstLeg, ...remainingLegs] = viaMushin.journey.legs;
    const tripWithRepeatedLeg = {
      ...viaMushin,
      journey: {
        ...viaMushin.journey,
        legs: [firstLeg, firstLeg, ...remainingLegs],
      },
    };

    const steps = buildNavigationSteps(
      tripWithRepeatedLeg,
      stopById,
      hospital,
    );

    expect(steps.map((step) => step.title)).toEqual([
      "Keke to Mushin",
      "Bus to Onipan",
      "Walk to National Orthopaedic Hospital",
      "You have arrived",
    ]);
  });
});

describe("moving through the steps", () => {
  it("goes forward and back, and never past the first or the last step", () => {
    expect(nextStepIndex(0, 4)).toBe(1);
    expect(nextStepIndex(3, 4)).toBe(3);
    expect(nextStepIndex(10, 4)).toBe(3);
    expect(previousStepIndex(2)).toBe(1);
    expect(previousStepIndex(0)).toBe(0);
    expect(previousStepIndex(-5)).toBe(0);
  });

  it("copes with impossible numbers", () => {
    expect(nextStepIndex(Number.NaN, 4)).toBe(1);
    expect(nextStepIndex(-3, 4)).toBe(1);
    expect(previousStepIndex(Number.NaN)).toBe(0);
    expect(nextStepIndex(0, 0)).toBe(0);
  });
});
