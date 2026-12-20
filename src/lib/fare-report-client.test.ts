import { describe, expect, it } from "vitest";
import type { Segment } from "./domain";
import {
  parsePaidInput,
  reportableRides,
  sendFareReport,
} from "./fare-report-client";

function leg(overrides: Partial<Segment>): Segment {
  return {
    id: "seg_bus_a_b",
    route_id: "route_a",
    from_stop_id: "stop_a",
    to_stop_id: "stop_b",
    mode: "bus",
    description: "Bus from A to B",
    fare_type: "range",
    fare_min: 300,
    fare_max: 500,
    time_min: 10,
    time_max: 20,
    source: "survey",
    confidence: "low",
    verified_at: "2026-12-01",
    ...overrides,
  };
}

describe("reportableRides", () => {
  it("lists rides with a fare, once each, and leaves out walks", () => {
    const rides = reportableRides([
      leg({ id: "seg_walk_x", mode: "walk", fare_min: 0, fare_max: 0 }),
      leg({ id: "seg_keke_a", mode: "keke", description: "Keke to Mushin" }),
      leg({ id: "seg_bus_b" }),
      leg({ id: "seg_bus_b" }),
    ]);
    expect(rides.map((ride) => ride.id)).toEqual(["seg_keke_a", "seg_bus_b"]);
    expect(rides[0].label).toBe("Keke: Keke to Mushin");
    expect(rides[0].shownFare).toContain("300");
  });
});

describe("parsePaidInput", () => {
  it("accepts the ways people write naira", () => {
    expect(parsePaidInput("500")).toBe(500);
    expect(parsePaidInput(" 1,200 ")).toBe(1200);
    expect(parsePaidInput("₦300")).toBe(300);
    expect(parsePaidInput("N450")).toBe(450);
  });

  it("refuses anything that is not a sensible whole amount", () => {
    for (const bad of ["", "0", "-5", "12.5", "abc", "100001", "1e3", "5 0 0x"])
      expect(parsePaidInput(bad)).toBeNull();
  });
});

describe("sendFareReport", () => {
  const draft = { segmentId: "seg_bus_a_b", paid: 500, note: "", website: "" };

  it("sends JSON to our own endpoint, leaving out empty boxes", async () => {
    let sent: { url: string; init?: RequestInit } | null = null;
    const result = await sendFareReport(
      { ...draft, note: "  rush hour  " },
      async (url, init) => {
        sent = { url, init };
        return new Response("{}", { status: 201 });
      },
    );
    expect(result).toEqual({ ok: true });
    expect(sent!.url).toBe("/api/reports");
    expect(sent!.init?.method).toBe("POST");
    expect(JSON.parse(String(sent!.init?.body))).toEqual({
      segmentId: "seg_bus_a_b",
      paid: 500,
      note: "rush hour",
    });
  });

  it("turns each status into a reason", async () => {
    const cases = [
      [429, "rate_limited"],
      [503, "switched_off"],
      [400, "bad_request"],
      [415, "bad_request"],
      [502, "server_error"],
      [500, "server_error"],
    ] as const;
    for (const [status, reason] of cases) {
      const result = await sendFareReport(
        draft,
        async () => new Response("{}", { status }),
      );
      expect(result).toEqual({ ok: false, reason });
    }
  });

  it("reports a network failure", async () => {
    const result = await sendFareReport(draft, async () => {
      throw new TypeError("offline");
    });
    expect(result).toEqual({ ok: false, reason: "network" });
  });
});
