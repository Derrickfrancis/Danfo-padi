import { describe, expect, it } from "vitest";
import routesJson from "./fixtures/sample/routes.json";
import routeStopsJson from "./fixtures/sample/route-stops.json";
import segmentsJson from "./fixtures/sample/segments.json";
import stopsJson from "./fixtures/sample/stops.json";
import { NetworkSchema, type Segment, type Stop } from "./domain";
import { sortJourneys } from "./ranking";
import { searchTrips } from "./search";
import { summarizeJourney } from "./summary";

const network = NetworkSchema.parse({
  stops: stopsJson,
  routes: routesJson,
  route_stops: routeStopsJson,
  segments: segmentsJson,
});

// Real coordinates from the sample stops.
const ishaga = { lat: 6.533, lng: 3.329 };
const hospital = { lat: 6.53, lng: 3.379 };
// Inside Lagos, but with no stop within a kilometre.
const farAway = { lat: 6.7, lng: 3.5 };

// A small stop, for tests that build their own little network.
function stop(id: string, lat: number, lng: number): Stop {
  return { id, name: id, area: "Test", lat, lng, type: "bus_stop" };
}

// A bus between two stops with one fixed fare and time, so each test controls exactly what it compares.
function ride(
  id: string,
  from: string,
  to: string,
  fare: number,
  minutes: number,
): Segment {
  return {
    id,
    route_id: `route_${id}`,
    from_stop_id: from,
    to_stop_id: to,
    mode: "bus",
    description: id,
    time_min: minutes,
    time_max: minutes,
    fare_type: "fixed",
    fare_min: fare,
    fare_max: fare,
    source: "sample",
    confidence: "sample",
  };
}

describe("searchTrips", () => {
  it("finds the two prototype journeys when standing at the stops", () => {
    const trips = searchTrips(network, ishaga, hospital, {
      maxWalkMeters: 300,
    });
    expect(trips).toHaveLength(2);

    const [viaMushin, viaOshodi] = trips;
    expect(viaMushin.journey.id.startsWith("seg_keke_ishaga_mushin")).toBe(
      true,
    );
    expect(viaMushin.badges).toEqual(["cheapest"]);
    expect(viaMushin.access.stop.id).toBe("stop_ishaga");
    expect(viaMushin.access.walkMinutes).toBe(0);
    expect(viaMushin.egress.stop.id).toBe("stop_hospital");
    expect(viaMushin.summary.timeMin).toBe(51);
    expect(viaMushin.summary.timeMax).toBe(95);

    expect(viaOshodi.badges).toEqual(["fastest"]);
    // The tab sorting keeps the extra walking details on each result.
    expect(sortJourneys(trips, "fastest")[0].access.stop.id).toBe(
      "stop_ishaga",
    );
  });

  it("adds the walk to the first stop to the journey time", () => {
    // About 400 m north of Ishaga, which is a 7 minute walk.
    const trips = searchTrips(network, { lat: 6.5366, lng: 3.329 }, hospital, {
      maxWalkMeters: 600,
    });
    const viaMushin = trips[0];
    expect(viaMushin.access.stop.id).toBe("stop_ishaga");
    expect(viaMushin.access.meters).toBe(400);
    expect(viaMushin.access.walkMinutes).toBe(7);
    expect(viaMushin.summary.timeMin).toBe(51 + 7);
    expect(viaMushin.summary.timeMax).toBe(95 + 7);
  });

  it("returns nothing when no stop is near the start", () => {
    expect(searchTrips(network, farAway, hospital)).toEqual([]);
  });

  it("returns nothing when no stop is near the destination", () => {
    expect(searchTrips(network, ishaga, farAway)).toEqual([]);
  });

  it("returns nothing for impossible coordinates or distances", () => {
    expect(
      searchTrips(network, { lat: Number.NaN, lng: 3.3 }, hospital),
    ).toEqual([]);
    expect(
      searchTrips(network, ishaga, hospital, { maxWalkMeters: Number.NaN }),
    ).toEqual([]);
  });

  it("returns nothing when both places are served by the same single stop", () => {
    expect(searchTrips(network, ishaga, ishaga)).toEqual([]);
  });

  it("keeps working, and stays small, when asked for silly amounts", () => {
    const trips = searchTrips(network, ishaga, hospital, {
      maxStopsPerEnd: 1000,
      maxWalkMeters: 1_000_000,
    });
    expect(trips.length).toBeGreaterThan(0);
    expect(trips.length).toBeLessThanOrEqual(8);
  });

  it("ignores impossible extra walking minutes", () => {
    const journey = { id: "j", legs: [network.segments[0]] };
    const normal = summarizeJourney(journey);
    for (const bad of [-5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const summary = summarizeJourney({ ...journey, extraWalkMinutes: bad });
      expect(summary.timeMin).toBe(normal.timeMin);
      expect(summary.timeMax).toBe(normal.timeMax);
    }
    expect(summarizeJourney({ ...journey, extraWalkMinutes: 8 }).timeMin).toBe(
      normal.timeMin + 8,
    );
  });
});

describe("searchTrips near-duplicates", () => {
  it("does not list a trip that only stops short of another that reaches the destination by an explicit walk", () => {
    const trips = searchTrips(network, ishaga, hospital, {
      maxWalkMeters: 1000,
    });
    expect(trips.map((trip) => trip.journey.id).sort()).toEqual([
      "seg_bus_ishaga_oshodi>seg_walk_oshodi_third_lane>seg_bus_third_lane_hospital",
      "seg_keke_ishaga_mushin>seg_bus_mushin_onipan>seg_walk_onipan_hospital",
    ]);
  });

  it("keeps the shorter trip when the data has no walk to finish it", () => {
    const withoutWalk = {
      stops: network.stops,
      segments: network.segments.filter(
        (segment) => segment.id !== "seg_walk_onipan_hospital",
      ),
    };
    const ids = searchTrips(withoutWalk, ishaga, hospital, {
      maxWalkMeters: 1000,
    }).map((trip) => trip.journey.id);
    expect(ids).toContain("seg_keke_ishaga_mushin>seg_bus_mushin_onipan");
  });

  it("does not offer a trip that reaches the destination and then walks away from it", () => {
    const leg = (
      id: string,
      from: string,
      to: string,
      mode: Segment["mode"],
    ): Segment => ({
      ...ride(id, from, to, 100, 5),
      mode,
      route_id: mode === "walk" ? undefined : "r1",
      fare_type: mode === "walk" ? "fixed" : "range",
      fare_min: mode === "walk" ? 0 : 100,
      fare_max: mode === "walk" ? 0 : 200,
    });

    const s1 = stop("s1", 6.53, 3.3);
    const s2 = stop("s2", 6.53, 3.32);
    const s3 = stop("s3", 6.538, 3.32); // about 900 m north of s2
    const small = {
      stops: [s1, s2, s3],
      segments: [
        leg("ride", "s1", "s2", "bus"),
        leg("walk", "s2", "s3", "walk"),
      ],
    };

    // Riding to s2 gets you there. Carrying on to s3 would only take you away again.
    const trips = searchTrips(small, s1, s2, { maxWalkMeters: 1000 });
    expect(trips.map((trip) => trip.journey.id)).toEqual(["ride"]);
  });
});

describe("searchTrips results", () => {
  it("walks no more than about 600 m to a stop unless told it may", () => {
    const farNorth = { lat: 6.5393, lng: 3.329 }; // about 700 m north of Ishaga
    expect(searchTrips(network, farNorth, hospital)).toEqual([]);
    expect(
      searchTrips(network, farNorth, hospital, { maxWalkMeters: 1000 }).length,
    ).toBeGreaterThan(0);
  });

  it("offers a trip with more changes next to a direct one when it is quicker", () => {
    // Four stops in a row, about 1.1 km apart (too far to walk between), with one bus between each pair.
    const stops = [
      stop("a", 6.53, 3.3),
      stop("b", 6.54, 3.3),
      stop("c", 6.55, 3.3),
      stop("d", 6.56, 3.3),
    ];
    const chain = [
      ride("ab", "a", "b", 100, 5),
      ride("bc", "b", "c", 100, 5),
      ride("cd", "c", "d", 100, 5),
    ];

    // Three rides are needed.
    const long = searchTrips({ stops, segments: chain }, stops[0], stops[3]);
    expect(long.map((trip) => trip.journey.id)).toEqual(["ab>bc>cd"]);
    expect(long[0].reason).toContain("2 transfers");

    // A direct bus that costs the same but is slower, even counting the waits to board each bus:
    // both are offered, so the rider can choose.
    const withDirect = [...chain, ride("ad", "a", "d", 300, 30)];
    const trips = searchTrips(
      { stops, segments: withDirect },
      stops[0],
      stops[3],
    );
    expect(trips.map((trip) => trip.journey.id).sort()).toEqual([
      "ab>bc>cd",
      "ad",
    ]);
  });

  it("allows up to three transfers, never four, and no needless change on the same road", () => {
    // Six stops in a row, about 1.1 km apart, with one bus between each pair.
    const stops = ["a", "b", "c", "d", "e", "f"].map((id, i) =>
      stop(id, 6.53 + i * 0.01, 3.3),
    );
    const chain = [
      ride("ab", "a", "b", 100, 5),
      ride("bc", "b", "c", 100, 5),
      ride("cd", "c", "d", 100, 5),
      ride("de", "d", "e", 100, 5),
      ride("ef", "e", "f", 100, 5),
    ];

    const four = searchTrips({ stops, segments: chain }, stops[0], stops[4]);
    expect(four.map((trip) => trip.journey.id)).toEqual(["ab>bc>cd>de"]);
    expect(four[0].reason).toContain("3 transfers");

    // Five rides are too many: no trip is offered.
    expect(searchTrips({ stops, segments: chain }, stops[0], stops[5])).toEqual([]);

    // A bus straight from a to c, no dearer and no slower than changing at b, makes the change at b
    // needless, so the four-ride trip that changes there is not offered.
    const withShorter = [...chain, ride("ac", "a", "c", 150, 8)];
    expect(
      searchTrips({ stops, segments: withShorter }, stops[0], stops[4]).map(
        (trip) => trip.journey.id,
      ),
    ).toEqual(["ac>cd>de"]);
  });

  it("offers a beaten trip that goes another way, but not a silly detour", () => {
    // A direct bus a to d, a slightly dearer and slower way by keke to b and bus on, and a far
    // dearer way through c.
    const stops = [
      stop("a", 6.53, 3.3),
      stop("b", 6.54, 3.31),
      stop("c", 6.54, 3.29),
      stop("d", 6.55, 3.3),
    ];
    const segments = [
      ride("ad", "a", "d", 300, 30),
      { ...ride("ab", "a", "b", 200, 15), mode: "keke" as const },
      ride("bd", "b", "d", 200, 15),
      ride("ac", "a", "c", 500, 20),
      ride("cd", "c", "d", 500, 20),
    ];
    const trips = searchTrips({ stops, segments }, stops[0], stops[3]);
    expect(trips.map((trip) => trip.journey.id)).toEqual(["ad", "ab>bd"]);
    expect(trips[1].reason).toBe("Another way, with one transfer");
  });

  it("never offers a needless change to another bus on the same road", () => {
    const stops = [
      stop("a", 6.53, 3.3),
      stop("b", 6.54, 3.3),
      stop("c", 6.55, 3.3),
    ];
    // Getting off at b saves no money and no time once the wait for the next bus is counted.
    const segments = [
      ride("ab", "a", "b", 200, 8),
      ride("bc", "b", "c", 200, 8),
      ride("ac", "a", "c", 300, 20),
    ];
    expect(
      searchTrips({ stops, segments }, stops[0], stops[2]).map(
        (trip) => trip.journey.id,
      ),
    ).toEqual(["ac"]);
  });

  it("shows at most five cards, always with the cheapest and the fastest", () => {
    const stops = [
      stop("a", 6.53, 3.3),
      stop("b", 6.54, 3.3),
      // Ten places to change, each well away from the others, and one for a very cheap slow way.
      ...Array.from({ length: 11 }, (_, i) => stop(`m${i}`, 6.535, 3.32 + i * 0.01)),
    ];
    // Ten ways where paying more gets you there sooner, so none beats another, plus one that is very
    // cheap but very slow, and a direct ride that is very quick but dear.
    const balanced = Array.from({ length: 10 }, (_, i) => [
      ride(`a_m${i}`, "a", `m${i}`, 150 + i * 5, 20 - i),
      ride(`m${i}_b`, `m${i}`, "b", 150 + i * 5, 20 - i),
    ]).flat();
    const segments = [
      ...balanced,
      ride("a_m10", "a", "m10", 25, 60),
      ride("m10_b", "m10", "b", 25, 60),
      ride("fast_dear", "a", "b", 2000, 2),
    ];

    const trips = searchTrips({ stops, segments }, stops[0], stops[1]);
    const ids = trips.map((trip) => trip.journey.id);
    expect(ids).toHaveLength(5);
    expect(ids).toContain("a_m10>m10_b");
    expect(ids).toContain("fast_dear");
    expect(
      trips.find((trip) => trip.journey.id === "a_m10>m10_b")?.badges,
    ).toEqual(["cheapest"]);
    expect(
      trips.find((trip) => trip.journey.id === "fast_dear")?.badges,
    ).toEqual(["fastest"]);
  });

  it("shows one card for rides between the same two stops on the same road", () => {
    const stops = [stop("a", 6.53, 3.3), stop("b", 6.54, 3.3)];
    const segments = [
      ride("bus_one", "a", "b", 300, 20),
      { ...ride("keke_one", "a", "b", 350, 22), mode: "keke" as const },
    ];
    expect(
      searchTrips({ stops, segments }, stops[0], stops[1]).map(
        (trip) => trip.journey.id,
      ),
    ).toEqual(["bus_one"]);
  });

  it("drops a ride to a stop on the same road as the line taken next", () => {
    // The bus from a to c stops at b; a keke from a to b to board it there is the same road.
    const stops = [
      stop("a", 6.53, 3.3),
      stop("b", 6.54, 3.3),
      stop("c", 6.55, 3.3),
    ];
    const line = (id: string, from: string, to: string, fare: number, minutes: number) => ({
      ...ride(id, from, to, fare, minutes),
      route_id: "route_a_c",
    });
    const segments = [
      line("ab", "a", "b", 200, 8),
      line("bc", "b", "c", 200, 8),
      line("ac", "a", "c", 300, 20),
      { ...ride("keke_ab", "a", "b", 100, 5), mode: "keke" as const },
    ];
    expect(
      searchTrips({ stops, segments }, stops[0], stops[2]).map(
        (trip) => trip.journey.id,
      ),
    ).toEqual(["ac"]);
  });
});

describe("searchTrips one trip per place", () => {
  // Stops 0.0001 degrees apart are about 11 m apart: the same place to a rider.
  const x = stop("x", 6.53, 3.3);
  const beside = stop("beside", 6.5301, 3.3);
  const far = stop("far", 6.56, 3.3); // about 3.3 km away

  it("does not offer a trip that begins by going to a stop beside the one you are at", () => {
    const segments = [
      ride("x_far", "x", "far", 300, 20),
      ride("beside_far", "beside", "far", 300, 20), // the same ride from the stop next door
      ride("beside_x", "beside", "x", 100, 3), // pointless: it takes you back to where you started
    ];
    const trips = searchTrips({ stops: [x, beside, far], segments }, x, far);
    expect(trips.map((trip) => trip.journey.id)).toEqual(["x_far"]);
  });

  it("still offers a trip from a stop on a different axis", () => {
    const west = stop("west", 6.535, 3.3); // about 550 m north of x, a different place
    const segments = [
      ride("x_far", "x", "far", 300, 20),
      ride("west_far", "west", "far", 200, 35),
    ];
    const trips = searchTrips({ stops: [x, west, far], segments }, x, far);
    expect(trips.map((trip) => trip.journey.id).sort()).toEqual([
      "west_far",
      "x_far",
    ]);
  });

  it("uses a stop beside you when the nearest one has no ride that helps", () => {
    const trips = searchTrips(
      {
        stops: [x, beside, far],
        segments: [ride("beside_far", "beside", "far", 300, 20)],
      },
      x,
      far,
    );
    expect(trips.map((trip) => trip.journey.id)).toEqual(["beside_far"]);
  });

  it("treats stops beside the destination as one place, and does not ride on past it", () => {
    const a = stop("a", 6.5599, 3.3); // about 11 m from b
    const b = stop("b", 6.56, 3.3);
    const segments = [
      ride("x_a", "x", "a", 300, 20),
      ride("x_b", "x", "b", 300, 20),
      ride("a_b", "a", "b", 100, 3), // carries on past the destination's own axis
    ];
    const trips = searchTrips({ stops: [x, a, b], segments }, x, b);
    expect(trips.map((trip) => trip.journey.id)).toEqual(["x_b"]);
  });
});

describe("searchTrips beaten trips", () => {
  const stops = [
    stop("a", 6.53, 3.3),
    stop("m", 6.545, 3.3),
    stop("b", 6.56, 3.3),
  ];

  it("hides a trip that costs more, takes longer and changes more than another", () => {
    const segments = [
      ride("ab", "a", "b", 300, 20),
      ride("am", "a", "m", 200, 15),
      ride("mb", "m", "b", 200, 20),
    ];
    const trips = searchTrips({ stops, segments }, stops[0], stops[2]);
    expect(trips.map((trip) => trip.journey.id)).toEqual(["ab"]);
  });

  it("keeps a trip that is cheaper but slower, since someone may want it", () => {
    const segments = [
      ride("ab", "a", "b", 300, 20),
      ride("am", "a", "m", 100, 30),
      ride("mb", "m", "b", 100, 30),
    ];
    const trips = searchTrips({ stops, segments }, stops[0], stops[2]);
    expect(trips.map((trip) => trip.journey.id).sort()).toEqual([
      "ab",
      "am>mb",
    ]);
  });
});
