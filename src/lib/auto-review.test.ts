import { describe, expect, it } from "vitest";
import type { Stop } from "./domain";
import {
  AUTO_RULES,
  agreedRange,
  countVoters,
  decideFare,
  enoughVoters,
  metersFromLine,
  modeFor,
  newStopName,
  normalizePlace,
  spotOnLine,
  stopIdFor,
  stopNamed,
  suggestedRideFare,
  type FareVote,
} from "./auto-review";

const NOW = new Date("2026-12-24T12:00:00Z");
const daysAgo = (d: number) =>
  new Date(NOW.getTime() - d * 86_400_000).toISOString();
let n = 0;
const vote = (
  paid: number,
  rider: string | null,
  net: string | null,
  extra: Partial<FareVote> = {},
): FareVote => ({
  id: `id-${(n += 1)}`,
  paid,
  rider_hash: rider,
  network_hash: net,
  created_at: daysAgo(1),
  status: "pending",
  ...extra,
});
const ride = { id: "seg_bus_a_b", fare_min: 400, fare_max: 500 };

// N different riders, spread over three networks, each paying what amounts(i) says.
const crowd = (count: number, amount: (i: number) => number, extra: Partial<FareVote> = {}) =>
  Array.from({ length: count }, (_, i) => vote(amount(i), `r${i}`, `n${i % 3}`, extra));

describe("counting riders", () => {
  it("counts each rider and each network once, and reports without a code as one rider", () => {
    expect(countVoters([vote(1, "a", "x"), vote(1, "a", "y"), vote(1, null, "x"), vote(1, null, null)])).toEqual({
      riders: 2,
      networks: 3,
    });
  });

  it("needs 12 different riders on at least 3 networks", () => {
    expect(AUTO_RULES.ridersForFare).toBe(12);
    expect(enoughVoters(crowd(11, () => 1), 12)).toBe(false);
    expect(enoughVoters(crowd(12, () => 1), 12)).toBe(true);
    const twoNetworks = Array.from({ length: 12 }, (_, i) => vote(1, `r${i}`, `n${i % 2}`));
    expect(enoughVoters(twoNetworks, 12)).toBe(false);
    const oneRider = Array.from({ length: 12 }, (_, i) => vote(1, "same", `n${i}`));
    expect(enoughVoters(oneRider, 12)).toBe(false);
  });
});

describe("decideFare", () => {
  it("waits while fewer than 12 riders agree", () => {
    const d = decideFare(ride, crowd(11, () => 650), NOW);
    expect(d).toEqual({ segmentId: ride.id, approve: [], reject: [], newFare: null });
  });

  it("sets the fare to what 12 riders paid, and approves their reports", () => {
    const votes = crowd(12, (i) => 600 + (i % 3) * 50); // 600, 650 and 700
    const d = decideFare(ride, votes, NOW);
    expect(d.newFare).toEqual({ min: 600, max: 700 });
    expect(d.approve.map((c) => c.id)).toEqual(votes.map((v) => v.id));
    expect(d.reject).toEqual([]);
  });

  it("counts reports approved earlier, and leaves the fare alone when riders agree with it", () => {
    const fares = (i: number) => [400, 450, 500][i % 3];
    const votes = [
      ...crowd(6, fares, { status: "approved" }).map((v, i) => ({ ...v, rider_hash: `old${i}` })),
      ...crowd(6, fares),
    ];
    const d = decideFare(ride, votes, NOW);
    expect(d.newFare).toBeNull();
    expect(d.approve).toHaveLength(6);
  });

  it("rejects an impossible report straight away", () => {
    const silly = vote(5000, "a", "x");
    expect(decideFare(ride, [silly], NOW).reject).toEqual([{ id: silly.id, note: "auto: far from the fare we show" }]);
  });

  it("leaves out a rider far from the others once the rest agree", () => {
    const odd = vote(1100, "odd", "w");
    const d = decideFare(ride, [...crowd(12, () => 450), odd], NOW);
    expect(d.reject.map((c) => c.id)).toEqual([odd.id]);
    expect(d.approve).toHaveLength(12);
  });

  it("one rider sending many reports is still one rider", () => {
    const d = decideFare(ride, Array.from({ length: 20 }, (_, i) => vote(900, "a", `n${i}`)), NOW);
    expect(d.newFare).toBeNull();
    expect(d.approve).toEqual([]);
  });

  it("closes reports nobody confirmed in 90 days", () => {
    const old = vote(450, "a", "x", { created_at: daysAgo(120) });
    expect(decideFare(ride, [old], NOW).reject).toEqual([{ id: old.id, note: "auto: no other rider confirmed it in 90 days" }]);
  });
});

describe("agreedRange", () => {
  it("runs from lowest to highest for a few riders, the middle half for five or more, rounded to ₦50", () => {
    expect(agreedRange([700, 750, 800])).toEqual({ min: 700, max: 800 });
    expect(agreedRange([600, 640, 700, 720, 900])).toEqual({
      min: 650,
      max: 700,
    });
    expect(agreedRange([300, 300, 300])).toEqual({ min: 300, max: 300 });
  });
});

describe("places riders type", () => {
  const stops: Stop[] = [
    {
      id: "stop_ikotun",
      name: "Ikotun",
      area: "Alimosho",
      lat: 6.549,
      lng: 3.268,
      type: "bus_stop",
    },
    {
      id: "stop_chemist",
      name: "Chemist (Okota Road)",
      area: "Isolo",
      lat: 6.51,
      lng: 3.31,
      type: "bus_stop",
    },
    {
      id: "stop_mass",
      name: "Mass Burial",
      local_alias: "Remembrance Arcade",
      area: "Isolo",
      lat: 6.53,
      lng: 3.316,
      type: "bus_stop",
    },
  ];

  it("ignores case, spaces and 'bus stop'", () => {
    expect(normalizePlace(" IKOTUN Bus-stop ")).toBe("ikotun");
    expect(stopNamed("ikotun busstop", stops)?.id).toBe("stop_ikotun");
    expect(stopNamed("Chemist", stops)?.id).toBe("stop_chemist");
    expect(stopNamed("remembrance arcade", stops)?.id).toBe("stop_mass");
    expect(stopNamed("Somewhere else", stops)).toBeNull();
  });

  it("names a new stop with riders' words when they match Google, else keeps both", () => {
    expect(
      newStopName(
        ["mafoluku", "Mafoluku"],
        "Mafoluku Bus Terminal",
        "Oshodi, Lagos",
      ),
    ).toEqual({ name: "Mafoluku" });
    expect(
      newStopName(
        ["mass burial", "Mass Burial"],
        "Remembrance Arcade",
        "G8H8+XCV, Isolo",
      ),
    ).toEqual({
      name: "Remembrance Arcade",
      alias: "Mass Burial",
    });
    expect(
      newStopName(["<script>", "http://x.y/z?q=1&r=2"], "Ago Palace", "Okota"),
    ).toEqual({ name: "Ago Palace" });
  });

  it("makes a stop id that is not taken", () => {
    expect(stopIdFor("Ago Palace", new Set(["stop_ago_palace"]))).toBe(
      "stop_ago_palace_2",
    );
  });

  it("maps vehicles to our modes, and leaves BRT and other for a person", () => {
    expect(modeFor("korope")).toEqual({ mode: "bus", vehicle: "korope" });
    expect(modeFor("keke")).toEqual({ mode: "keke" });
    expect(modeFor("brt")).toBeNull();
    expect(modeFor(null)).toBeNull();
  });
});

describe("where a new stop sits", () => {
  const road = [
    { lat: 6.53, lng: 3.3 },
    { lat: 6.53, lng: 3.31 },
  ];

  it("measures the distance to a road", () => {
    expect(metersFromLine({ lat: 6.531, lng: 3.305 }, road)).toBeGreaterThan(
      100,
    );
    expect(metersFromLine({ lat: 6.531, lng: 3.305 }, road)).toBeLessThan(120);
  });

  it("finds the line and the two stops it lies between", () => {
    const lines = [{ mode: "bus", stops: ["stop_a", "stop_b", "stop_c"] }];
    const shapeOf = (_m: string, from: string) =>
      from === "stop_b" ? road : null;
    expect(
      spotOnLine({ lat: 6.5305, lng: 3.305 }, lines, shapeOf),
    ).toMatchObject({ line: 0, after: 1 });
    expect(spotOnLine({ lat: 6.56, lng: 3.305 }, lines, shapeOf)).toBeNull();
  });
});

describe("suggestedRideFare", () => {
  const rule = { min: 300, max: 300 };
  const rv = (fare: number | null, i: number) => ({ id: `s${i}`, created_at: daysAgo(1), fare, rider_hash: `r${i}`, network_hash: `n${i % 3}` });
  const many = (count: number, fare: (i: number) => number | null) => Array.from({ length: count }, (_, i) => rv(fare(i), i));

  it("uses riders' fares when 12 of them give about the same fare", () => {
    expect(suggestedRideFare(many(12, () => 400), rule)).toEqual({ min: 400, max: 400 });
  });

  it("falls back to the rule when fewer than 12 fares agree, or they are impossible", () => {
    expect(suggestedRideFare(many(12, (i) => (i < 11 ? 400 : null)), rule)).toBeNull();
    expect(suggestedRideFare(many(12, () => 5000), rule)).toBeNull();
  });
});
