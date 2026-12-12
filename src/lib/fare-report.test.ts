import { describe, expect, it } from "vitest";
import {
  buildReportRow,
  isUnusual,
  MAX_NOTE_CHARS,
  parseFareReport,
  timeBandOf,
} from "./fare-report";

describe("parseFareReport", () => {
  it("accepts a good report and tidies the note", () => {
    expect(
      parseFareReport({ segmentId: "seg_bus_isolo_market_oshodi", paid: 450 }),
    ).toEqual({
      kind: "report",
      report: {
        segmentId: "seg_bus_isolo_market_oshodi",
        paid: 450,
        note: null,
      },
    });
    const withNote = parseFareReport({
      segmentId: "seg_a",
      paid: 300,
      note: "  Rush   hour\u0007 fare \n",
    });
    expect(withNote).toEqual({
      kind: "report",
      report: { segmentId: "seg_a", paid: 300, note: "Rush hour fare" },
    });
    expect(
      parseFareReport({ segmentId: "seg_a", paid: 300, note: "   " }),
    ).toEqual({
      kind: "report",
      report: { segmentId: "seg_a", paid: 300, note: null },
    });
  });

  it("refuses anything that is not exactly the right shape", () => {
    const bad: unknown[] = [
      null,
      "text",
      42,
      [],
      {},
      { segmentId: "seg_a" },
      { paid: 300 },
      { segmentId: "seg_a", paid: "300" }, // a number is needed, not text
      { segmentId: "seg_a", paid: 0 },
      { segmentId: "seg_a", paid: -50 },
      { segmentId: "seg_a", paid: 99.5 },
      { segmentId: "seg_a", paid: 100_001 },
      { segmentId: "seg_a", paid: Number.NaN },
      { segmentId: "SEG A", paid: 300 },
      { segmentId: "seg_a;drop table", paid: 300 },
      { segmentId: "x".repeat(65), paid: 300 },
      { segmentId: "seg_a", paid: 300, extra: "field" },
      { segmentId: "seg_a", paid: 300, note: 42 },
      { segmentId: "seg_a", paid: 300, note: "n".repeat(MAX_NOTE_CHARS + 1) },
    ];
    for (const body of bad)
      expect(parseFareReport(body)).toEqual({ kind: "invalid" });
  });

  it("spots a robot by the box that people never see", () => {
    expect(
      parseFareReport({
        segmentId: "seg_a",
        paid: 300,
        website: "http://spam.example",
      }),
    ).toEqual({ kind: "bot" });
    // An empty trap box, as a person's browser sends it, is fine.
    expect(
      parseFareReport({ segmentId: "seg_a", paid: 300, website: "" }).kind,
    ).toBe("report");
  });
});

describe("timeBandOf", () => {
  // Lagos time is UTC plus one hour, all year.
  const at = (hour: number, minute = 0) =>
    new Date(Date.UTC(2026, 10, 30, hour, minute));

  it("works out the part of the day from Lagos time, including the edges", () => {
    expect(timeBandOf(at(4, 59))).toBe("night"); // 05:59 in Lagos
    expect(timeBandOf(at(5, 0))).toBe("morning_rush"); // 06:00
    expect(timeBandOf(at(8, 59))).toBe("morning_rush"); // 09:59
    expect(timeBandOf(at(9, 0))).toBe("midday"); // 10:00
    expect(timeBandOf(at(14, 59))).toBe("midday"); // 15:59
    expect(timeBandOf(at(15, 0))).toBe("evening_rush"); // 16:00
    expect(timeBandOf(at(18, 59))).toBe("evening_rush"); // 19:59
    expect(timeBandOf(at(19, 0))).toBe("night"); // 20:00
    expect(timeBandOf(at(23, 30))).toBe("night"); // 00:30 the next day
  });
});

describe("isUnusual and buildReportRow", () => {
  const segment = { fare_min: 300, fare_max: 500 };

  it("marks a report far from the range we show", () => {
    expect(isUnusual(400, segment)).toBe(false);
    expect(isUnusual(1000, segment)).toBe(false); // exactly twice the top is still fine
    expect(isUnusual(1001, segment)).toBe(true);
    expect(isUnusual(150, segment)).toBe(false); // exactly half the bottom is still fine
    expect(isUnusual(149, segment)).toBe(true);
  });

  it("builds exactly the row that is saved, always starting as pending", () => {
    const now = new Date(Date.UTC(2026, 10, 30, 8, 0)); // 09:00 in Lagos
    const row = buildReportRow(
      { segmentId: "seg_a", paid: 1200, note: null },
      segment,
      now,
    );
    expect(row).toEqual({
      segment_id: "seg_a",
      paid_naira: 1200,
      note: null,
      time_band: "morning_rush",
      unusual: true,
      status: "pending",
    });
  });
});
