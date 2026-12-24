import { describe, expect, it } from "vitest";
import { sendTrip, tripBody } from "./trip-client";
import { learnFromTrips, newStretches, type TripVote } from "./trip-learning";
import { buildTripRow, handleTrip, parseTrip } from "./trip-report";
import { parseTripSharing, readTripSharing, setTripSharing } from "./trip-sharing-store";
import { addFix, canShare, newTripLog, stopsNearTrip, type TraceStop } from "./trip-trace";

// Three stops on a line about 1.1 km apart, going north, and one far away.
const A: TraceStop = { id: "stop_a", lat: 6.5, lng: 3.33 };
const B: TraceStop = { id: "stop_b", lat: 6.51, lng: 3.33 };
const C: TraceStop = { id: "stop_c", lat: 6.52, lng: 3.33 };
const FAR: TraceStop = { id: "stop_far", lat: 6.7, lng: 3.33 };
const STOPS = [A, B, C, FAR];
const at = (stop: TraceStop, accuracy = 20) => ({ lat: stop.lat + 0.0005, lng: stop.lng, accuracy });
const MIN = 60_000;

describe("recording a trip on the phone", () => {
  it("keeps only the stops passed, with the minute each was reached", () => {
    let log = newTripLog(0);
    log = addFix(log, at(A), 0, STOPS);
    log = addFix(log, at(A), MIN, STOPS); // still at A
    log = addFix(log, { lat: 6.505, lng: 3.33, accuracy: 20 }, 2 * MIN, STOPS); // between stops
    log = addFix(log, at(B), 3 * MIN, STOPS);
    log = addFix(log, at(C), 7 * MIN, STOPS);
    expect(log.passed).toEqual([
      { stop: "stop_a", min: 0 },
      { stop: "stop_b", min: 3 },
      { stop: "stop_c", min: 7 },
    ]);
    expect(canShare(log)).toBe(true);
    // Nothing about the position itself is in the log.
    expect(JSON.stringify(log)).not.toContain("6.505");
  });

  it("ignores vague positions and takes back GPS wobble between two stops", () => {
    let log = newTripLog(0);
    log = addFix(log, at(A, 500), 0, STOPS);
    expect(log.passed).toEqual([]);
    log = addFix(log, at(A), 0, STOPS);
    log = addFix(log, at(B), MIN, STOPS);
    log = addFix(log, at(A), 2 * MIN, STOPS);
    expect(log.passed.map((p) => p.stop)).toEqual(["stop_a"]);
    expect(canShare(log)).toBe(false);
  });

  it("sends the phone only the stops near the trip", () => {
    expect(stopsNearTrip(STOPS, [A, C]).map((s) => s.id)).toEqual(["stop_a", "stop_b", "stop_c"]);
  });
});

describe("the trip sharing answer", () => {
  const memory = () => {
    const data = new Map<string, string>();
    return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  };

  it("is unasked until the rider answers, then remembered", () => {
    const store = memory();
    expect(readTripSharing(store)).toBe("unasked");
    setTripSharing("yes", store);
    expect(readTripSharing(store)).toBe("yes");
    setTripSharing("no", store);
    expect(readTripSharing(store)).toBe("no");
    expect(parseTripSharing("maybe")).toBe("unasked");
  });
});

const known = new Set(["stop_a", "stop_b", "stop_c"]);
const goodTrip = {
  planned: ["stop_a", "stop_c"],
  passed: [
    { stop: "stop_a", min: 0 },
    { stop: "stop_b", min: 3 },
    { stop: "stop_c", min: 7 },
  ],
  vehicle: "danfo",
  paid: 300,
  rider: "0f8fad5b-d9cb-469f-a165-70867728950e",
};

describe("receiving a shared trip", () => {
  it("accepts a trip of our stops and saves only stops, minutes, vehicle and fare", () => {
    const parsed = parseTrip(goodTrip, known);
    expect(parsed.kind).toBe("trip");
    if (parsed.kind !== "trip") return;
    expect(buildTripRow(parsed.trip, { rider_hash: "a".repeat(32), network_hash: null })).toEqual({
      rider_hash: "a".repeat(32),
      planned_stops: ["stop_a", "stop_c"],
      passed_stops: ["stop_a", "stop_b", "stop_c"],
      passed_minutes: [0, 3, 7],
      vehicle: "danfo",
      paid_naira: 300,
      status: "pending",
    });
  });

  it("refuses unknown stops, minutes going back, repeated stops and positions", () => {
    expect(parseTrip({ ...goodTrip, planned: ["stop_a", "stop_x"] }, known).kind).toBe("invalid");
    expect(
      parseTrip({ ...goodTrip, passed: [{ stop: "stop_a", min: 5 }, { stop: "stop_b", min: 1 }] }, known).kind,
    ).toBe("invalid");
    expect(
      parseTrip({ ...goodTrip, passed: [{ stop: "stop_a", min: 0 }, { stop: "stop_a", min: 1 }] }, known).kind,
    ).toBe("invalid");
    expect(parseTrip({ ...goodTrip, lat: 6.5 }, known).kind).toBe("invalid");
    expect(
      parseTrip({ ...goodTrip, passed: [{ stop: "stop_a", min: 0, lat: 6.5 }, { stop: "stop_b", min: 1 }] }, known)
        .kind,
    ).toBe("invalid");
    expect(parseTrip({ ...goodTrip, vehicle: "plane" }, known).kind).toBe("invalid");
    expect(parseTrip({ ...goodTrip, website: "spam" }, known).kind).toBe("bot");
  });

  it("answers with fixed sentences and saves nothing for a robot", async () => {
    const saved: unknown[] = [];
    const insert = async (row: unknown) => {
      saved.push(row);
      return true;
    };
    const base = { allowed: true, knownStops: known, insert };
    expect((await handleTrip({ ...base, body: goodTrip })).status).toBe(201);
    expect((await handleTrip({ ...base, body: { ...goodTrip, website: "x" } })).status).toBe(201);
    expect(saved).toHaveLength(1);
    expect((await handleTrip({ ...base, body: goodTrip, allowed: false })).status).toBe(429);
    expect((await handleTrip({ ...base, body: goodTrip, insert: null })).status).toBe(503);
    expect((await handleTrip({ ...base, body: { nope: 1 } })).status).toBe(400);
  });
});

describe("sending a shared trip", () => {
  const draft = {
    planned: ["stop_a", "stop_c"],
    log: { startedAt: 123, passed: goodTrip.passed },
    vehicle: "danfo" as const,
    paid: null,
    website: "",
    rider: null,
  };

  it("sends stop names and minutes only, never when the trip started", () => {
    expect(tripBody(draft)).toEqual({ planned: draft.planned, passed: goodTrip.passed, vehicle: "danfo" });
  });

  it("turns the status number into a result", async () => {
    const answer = (status: number) => async () => new Response(null, { status });
    expect(await sendTrip(draft, answer(201))).toEqual({ ok: true });
    expect(await sendTrip(draft, answer(429))).toEqual({ ok: false, reason: "rate_limited" });
    expect(await sendTrip(draft, answer(503))).toEqual({ ok: false, reason: "switched_off" });
    expect(await sendTrip(draft, answer(400))).toEqual({ ok: false, reason: "bad_request" });
    expect(await sendTrip(draft, answer(500))).toEqual({ ok: false, reason: "server_error" });
    expect(await sendTrip(draft, async () => Promise.reject(new Error("offline")))).toEqual({
      ok: false,
      reason: "network",
    });
  });
});

describe("learning new ways from shared trips", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  const where = (id: string) => STOPS.find((s) => s.id === id);
  // The app has a ride from A to B only.
  const hasRide = (from: string, to: string) => from === "stop_a" && to === "stop_b";
  const trip = (i: number, extra: Partial<TripVote> = {}): TripVote => ({
    id: `t${i}`,
    created_at: "2026-11-20T12:00:00Z",
    passed: ["stop_a", "stop_b", "stop_c"],
    minutes: [0, 3, 7],
    vehicle: "danfo",
    paid: null,
    rider_hash: `r${i}`,
    network_hash: `n${i % 3}`,
    ...extra,
  });
  const crowd = (count: number, extra: Partial<TripVote> = {}) =>
    Array.from({ length: count }, (_, i) => trip(i, extra));

  it("finds the stretches the app has no ride for", () => {
    expect(newStretches(["stop_a", "stop_b", "stop_c"], hasRide)).toEqual([{ start: 1, end: 2 }]);
    expect(newStretches(["stop_a", "stop_b"], hasRide)).toEqual([]);
    expect(newStretches(["stop_c", "stop_b", "stop_a"], () => false)).toEqual([{ start: 0, end: 2 }]);
  });

  it("adds a new way once 12 riders on 3 networks took it, and not before", () => {
    expect(learnFromTrips(crowd(11), hasRide, where, now).learned).toEqual([]);
    const result = learnFromTrips(crowd(12), hasRide, where, now);
    expect(result.learned).toEqual([
      { mode: "bus", stops: ["stop_b", "stop_c"], riders: 12, fare: null },
    ]);
    expect(result.approve).toHaveLength(12);
    const twoNetworks = crowd(12).map((t, i) => ({ ...t, network_hash: `n${i % 2}` }));
    expect(learnFromTrips(twoNetworks, hasRide, where, now).learned).toEqual([]);
  });

  it("uses riders' fare only when the whole trip was the new way", () => {
    const whole = crowd(12, { passed: ["stop_b", "stop_c"], minutes: [0, 4], paid: 300 });
    expect(learnFromTrips(whole, hasRide, where, now).learned[0].fare).toEqual({ min: 300, max: 300 });
    const part = crowd(12, { paid: 300 });
    expect(learnFromTrips(part, hasRide, where, now).learned[0].fare).toBeNull();
  });

  it("deletes trips that teach nothing: known ways, walking, other vehicles and old ones", () => {
    const result = learnFromTrips(
      [
        trip(1, { passed: ["stop_a", "stop_b"], minutes: [0, 3] }),
        trip(2, { minutes: [0, 3, 40] }),
        trip(3, { vehicle: "mixed" }),
        trip(4, { created_at: "2026-08-01T12:00:00Z" }),
      ],
      hasRide,
      where,
      now,
    );
    expect(result.approve.map((c) => c.id)).toEqual(["t1"]);
    expect(result.reject.map((c) => c.id).sort()).toEqual(["t2", "t3", "t4"]);
    expect(result.learned).toEqual([]);
  });
});
