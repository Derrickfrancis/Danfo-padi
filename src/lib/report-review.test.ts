import { describe, expect, it } from "vitest";
import {
  adviceFor,
  fetchReports,
  formatApproved,
  formatPending,
  median,
  parseRecords,
  resolveIds,
  safeText,
  setStatus,
  shortCode,
  summariseByRide,
  type ReportRecord,
} from "./report-review";

const ID = (n: number) =>
  `${n.toString(16).padStart(8, "0")}-1111-4111-8111-111111111111`;

function record(
  n: number,
  overrides: Partial<ReportRecord> = {},
): ReportRecord {
  return {
    id: ID(n),
    created_at: "2026-12-01T08:00:00Z",
    segment_id: "seg_bus_a_b",
    paid_naira: 450,
    note: null,
    time_band: "midday",
    unusual: false,
    status: "pending",
    ...overrides,
  };
}

describe("parseRecords", () => {
  it("keeps good rows and skips, and counts, anything else", () => {
    const rows = [
      record(1),
      { nonsense: true },
      record(2),
      { ...record(3), paid_naira: "450" },
      { ...record(4), id: "not-a-uuid" },
    ];
    const result = parseRecords(rows);
    expect(result.records.map((r) => r.id)).toEqual([ID(1), ID(2)]);
    expect(result.skipped).toBe(3);
    expect(parseRecords("nope")).toEqual({ records: [], skipped: 0 });
  });
});

describe("median and summariseByRide", () => {
  it("finds the middle, rounding when there are two", () => {
    expect(median([])).toBe(0);
    expect(median([300, 500, 400])).toBe(400);
    expect(median([300, 500])).toBe(400);
    expect(median([300, 301])).toBe(301);
  });

  it("summarises each ride, the most reported first, with the time of day", () => {
    const records = [
      record(1, { paid_naira: 400, time_band: "morning_rush" }),
      record(2, { paid_naira: 500, time_band: "morning_rush" }),
      record(3, { paid_naira: 450 }),
      record(4, { segment_id: "seg_keke_c_d", paid_naira: 200, unusual: true }),
    ];
    const [bus, keke] = summariseByRide(records);
    expect(bus).toEqual({
      segmentId: "seg_bus_a_b",
      count: 3,
      median: 450,
      lowest: 400,
      highest: 500,
      unusualCount: 0,
      byBand: {
        morning_rush: { count: 2, median: 450 },
        midday: { count: 1, median: 450 },
      },
    });
    expect(keke.segmentId).toBe("seg_keke_c_d");
    expect(keke.unusualCount).toBe(1);
  });
});

describe("adviceFor", () => {
  const summary = (count: number, medianValue: number) => ({
    segmentId: "s",
    count,
    median: medianValue,
    lowest: 0,
    highest: 0,
    unusualCount: 0,
    byBand: {},
  });
  const shown = { fare_min: 300, fare_max: 500 };

  it("waits for enough reports, then says whether the middle fare is outside what we show", () => {
    expect(adviceFor(summary(2, 900), shown)).toContain("Wait for 3");
    expect(adviceFor(summary(5, 200), shown)).toContain("BELOW");
    expect(adviceFor(summary(5, 900), shown)).toContain("ABOVE");
    expect(adviceFor(summary(5, 400), shown)).toContain("No change needed");
    expect(adviceFor(summary(5, 400), undefined)).toContain(
      "not have this ride",
    );
  });
});

describe("resolveIds", () => {
  const shown = [record(0xa1b2c3d4), record(0xa1b2ffff), record(0x12345678)];

  it("turns the codes you typed into full ids from the list you were shown", () => {
    expect(resolveIds(["12345678"], shown)).toEqual({ ids: [ID(0x12345678)] });
    expect(resolveIds(["12345678", "12345678", "A1B2C3D4"], shown)).toEqual({
      ids: [ID(0x12345678), ID(0xa1b2c3d4)],
    });
    expect(shortCode(ID(0x12345678))).toBe("12345678");
  });

  it("stops on anything that is not exactly one report, and guesses nothing", () => {
    for (const codes of [
      [],
      ["zzzzzzzz"],
      ["12345"],
      ["deadbeef"],
      ["12345678; drop table"],
      Array.from({ length: 51 }, () => "12345678"),
    ]) {
      expect("error" in resolveIds(codes, shown)).toBe(true);
    }
    // two reports that start the same way cannot be told apart by the code
    const twins = [
      record(0xa1b2c3d4),
      { ...record(0xa1b2c3d4), id: "a1b2c3d4-2222-4222-8222-222222222222" },
    ];
    expect("error" in resolveIds(["a1b2c3d4"], twins)).toBe(true);
  });
});

// A pretend web connection.
function makeFetch(answer: { status: number; json?: unknown } | "throw") {
  const calls: { url: string; init: RequestInit }[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    if (answer === "throw") throw new Error("down");
    return {
      ok: answer.status >= 200 && answer.status < 300,
      status: answer.status,
      json: async () => answer.json,
    } as Response;
  }) as unknown as typeof fetch;
  return { impl, calls };
}

const config = {
  url: "https://abcdefghijklmnop.supabase.co",
  secretKey: `sb_secret_${"x".repeat(30)}`,
};

describe("fetchReports and setStatus", () => {
  it("asks only for one status, with the key in the one header it belongs in", async () => {
    const fake = makeFetch({ status: 200, json: [record(1), { bad: 1 }] });
    const result = await fetchReports(config, "pending", fake.impl);
    expect(result?.records).toHaveLength(1);
    expect(result?.skipped).toBe(1);
    expect(fake.calls[0].url).toContain(
      "/rest/v1/fare_reports?select=*&status=eq.pending&order=created_at.asc&limit=200",
    );
    const headers = fake.calls[0].init.headers as Record<string, string>;
    expect(headers.apikey).toBe(config.secretKey);
    expect(headers.Authorization).toBeUndefined();
  });

  it("gives back nothing when the database refuses or cannot be reached", async () => {
    expect(
      await fetchReports(config, "pending", makeFetch({ status: 401 }).impl),
    ).toBeNull();
    expect(
      await fetchReports(config, "pending", makeFetch("throw").impl),
    ).toBeNull();
  });

  it("changes the status of full ids only, and only of reports that are still pending", async () => {
    const fake = makeFetch({ status: 204 });
    expect(await setStatus(config, [ID(1), ID(2)], "approved", fake.impl)).toBe(
      true,
    );
    expect(fake.calls[0].url).toBe(
      `${config.url}/rest/v1/fare_reports?id=in.(${ID(1)},${ID(2)})&status=eq.pending`,
    );
    expect(fake.calls[0].init.method).toBe("PATCH");
    expect(fake.calls[0].init.body).toBe('{"status":"approved"}');
  });

  it("refuses anything that is not a full id, without contacting anything", async () => {
    const fake = makeFetch({ status: 204 });
    for (const ids of [
      [],
      ["12345678"],
      [ID(1), "x) or (1=1"],
      Array.from({ length: 51 }, (_, i) => ID(i + 1)),
    ]) {
      expect(await setStatus(config, ids, "rejected", fake.impl)).toBe(false);
    }
    expect(fake.calls).toHaveLength(0);
    expect(
      await setStatus(
        config,
        [ID(1)],
        "rejected",
        makeFetch({ status: 500 }).impl,
      ),
    ).toBe(false);
  });
});

describe("what is printed", () => {
  const describe_ = (id: string) =>
    id === "seg_bus_a_b" ? "Bus: Isolo market to Oshodi" : id;
  const shown = (id: string) =>
    id === "seg_bus_a_b" ? { fare_min: 400, fare_max: 600 } : undefined;

  it("cleans text from riders so it cannot change how your terminal behaves", () => {
    expect(safeText("fine\u001b[31m red\u0007 text")).toBe(
      "fine [31m red text",
    );
    expect(safeText("a\u202Eb")).toBe("a b"); // a character that reverses the text
    expect(safeText("x".repeat(300))).toHaveLength(80);
  });

  it("lists the waiting reports by ride, with the short code, the time of day, and a flag on unusual ones", () => {
    const lines = formatPending(
      [
        record(0x3f2a91bc, { paid_naira: 450, time_band: "morning_rush" }),
        record(0x7c01de45, {
          paid_naira: 3000,
          unusual: true,
          note: "asked for more",
        }),
      ],
      describe_,
      shown,
    );
    const text = lines.join("\n");
    expect(text).toContain(
      "Bus: Isolo market to Oshodi  (we show \u20A6400-\u20A6600)",
    );
    expect(text).toContain("3f2a91bc  \u20A6450  morning rush");
    expect(text).toContain(
      '7c01de45  \u20A63,000  midday  UNUSUAL  "asked for more"',
    );
    expect(text).toContain("2 waiting.");
    expect(formatPending([], describe_, shown)).toEqual([
      "No reports are waiting.",
    ]);
  });

  it("shows how approved reports compare with the fare we show", () => {
    const approved = [400, 450, 500].map((paid, i) =>
      record(i + 1, { paid_naira: paid, status: "approved" }),
    );
    const text = formatApproved(approved, describe_, shown).join("\n");
    expect(text).toContain(
      "3 approved. Middle \u20A6450, from \u20A6400 to \u20A6500.",
    );
    expect(text).toContain("midday: middle \u20A6450 (3)");
    expect(text).toContain("No change needed");
    expect(formatApproved([], describe_, shown)).toEqual([
      "No reports have been approved yet.",
    ]);
  });
});
