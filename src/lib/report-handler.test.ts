import { describe, expect, it } from "vitest";
import type { Segment } from "./domain";
import type { FareReportRow } from "./fare-report";
import { handleFareReport } from "./report-handler";

// Only the parts of a ride that the handler looks at.
const segments = [
  { id: "seg_bus_a_b", mode: "bus", fare_min: 300, fare_max: 500 },
  { id: "seg_walk_a_b", mode: "walk", fare_min: 0, fare_max: 0 },
] as Segment[];
const now = new Date(Date.UTC(2026, 10, 30, 8, 0));
const good = { segmentId: "seg_bus_a_b", paid: 450 };

// A pretend database that records what it is asked to save.
function makeInsert(result = true) {
  const rows: FareReportRow[] = [];
  return {
    rows,
    insert: async (row: FareReportRow) => {
      rows.push(row);
      return result;
    },
  };
}

describe("handleFareReport", () => {
  it("saves a good report as a pending row and thanks the person", async () => {
    const db = makeInsert();
    const outcome = await handleFareReport({
      body: good,
      allowed: true,
      now,
      segments,
      insert: db.insert,
    });
    expect(outcome).toEqual({
      status: 201,
      body: { ok: true, message: "Thank you. Your report was received." },
    });
    expect(db.rows).toEqual([
      {
        segment_id: "seg_bus_a_b",
        paid_naira: 450,
        note: null,
        time_band: "morning_rush",
        unusual: false,
        status: "pending",
      },
    ]);
  });

  it("marks an unusual fare, and still saves it", async () => {
    const db = makeInsert();
    await handleFareReport({
      body: { ...good, paid: 3000 },
      allowed: true,
      now,
      segments,
      insert: db.insert,
    });
    expect(db.rows[0].unusual).toBe(true);
  });

  it("stops a client that has sent too many before reading anything", async () => {
    const db = makeInsert();
    const outcome = await handleFareReport({
      body: good,
      allowed: false,
      now,
      segments,
      insert: db.insert,
    });
    expect(outcome.status).toBe(429);
    expect(db.rows).toHaveLength(0);
  });

  it("says plainly that reports are off when there is no database, and saves nothing", async () => {
    const outcome = await handleFareReport({
      body: good,
      allowed: true,
      now,
      segments,
      insert: null,
    });
    expect(outcome).toEqual({
      status: 503,
      body: { ok: false, message: "Fare reports are not switched on yet." },
    });
  });

  it("refuses anything that is not a proper report, or is about a ride we do not have, or a walk", async () => {
    const db = makeInsert();
    const bad: unknown[] = [
      null,
      {},
      { ...good, paid: 0 },
      { ...good, extra: 1 },
      { segmentId: "seg_nowhere", paid: 300 },
      { segmentId: "seg_walk_a_b", paid: 300 },
    ];
    for (const body of bad) {
      const outcome = await handleFareReport({
        body,
        allowed: true,
        now,
        segments,
        insert: db.insert,
      });
      expect(outcome.status).toBe(400);
    }
    expect(db.rows).toHaveLength(0);
  });

  it("thanks a robot the same way as a person, but saves nothing", async () => {
    const db = makeInsert();
    const outcome = await handleFareReport({
      body: { ...good, website: "http://spam.example" },
      allowed: true,
      now,
      segments,
      insert: db.insert,
    });
    expect(outcome.status).toBe(201);
    expect(db.rows).toHaveLength(0);
  });

  it("says so when the database could not save the report", async () => {
    const db = makeInsert(false);
    const outcome = await handleFareReport({
      body: good,
      allowed: true,
      now,
      segments,
      insert: db.insert,
    });
    expect(outcome.status).toBe(502);
    expect(outcome.body.ok).toBe(false);
  });

  it("never repeats anything the person sent in its answer", async () => {
    const db = makeInsert();
    const outcome = await handleFareReport({
      body: {
        segmentId: "seg_bus_a_b",
        paid: 450,
        note: "my phone is 0801 234 5678",
      },
      allowed: true,
      now,
      segments,
      insert: db.insert,
    });
    expect(JSON.stringify(outcome)).not.toMatch(/0801|phone|seg_bus_a_b|450/);
  });
});
