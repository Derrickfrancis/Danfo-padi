import { describe, expect, it } from "vitest";
import { parseFareReport } from "./fare-report";
import { voterHashes } from "./rider-hash";
import { getRiderId } from "./rider-id";
import { parseSuggestion } from "./suggestion";
import { insertVoterRow } from "./supabase-rest";

const CODE = "3f2a91bc-1d2e-4f3a-9b4c-5d6e7f8a9b0c";

describe("the phone's random code", () => {
  it("is made once and then kept", () => {
    const saved = new Map<string, string>();
    const store = {
      getItem: (k: string) => saved.get(k) ?? null,
      setItem: (k: string, v: string) => void saved.set(k, v),
    };
    expect(getRiderId(store, () => CODE)).toBe(CODE);
    expect(getRiderId(store, () => "should not be used")).toBe(CODE);
  });

  it("is left out when the phone cannot store it", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {},
    };
    expect(getRiderId(broken, () => CODE)).toBeNull();
    expect(getRiderId(undefined)).toBeNull();
  });
});

describe("scrambling who sent a report", () => {
  it("gives the same rider the same code, and cannot be read back", () => {
    const a = voterHashes("secret", CODE, "102.89.1.2");
    expect(a).toEqual(voterHashes("secret", CODE.toUpperCase(), "102.89.1.2"));
    expect(a.rider_hash).toMatch(/^[0-9a-f]{32}$/);
    expect(a.rider_hash).not.toContain(CODE.slice(0, 8));
    expect(a.network_hash).not.toBe(
      voterHashes("secret", CODE, "102.89.1.3").network_hash,
    );
    expect(voterHashes("other secret", CODE, "102.89.1.2").rider_hash).not.toBe(
      a.rider_hash,
    );
  });

  it("saves nothing without a secret, a code or an address", () => {
    expect(voterHashes(null, CODE, "1.2.3.4")).toEqual({
      rider_hash: null,
      network_hash: null,
    });
    expect(voterHashes("s", "not-a-code", "unknown")).toEqual({
      rider_hash: null,
      network_hash: null,
    });
  });
});

describe("reading the code from what the phone sent", () => {
  it("keeps a well-formed code and ignores anything else", () => {
    const report = parseFareReport({
      segmentId: "seg_a",
      paid: 300,
      rider: CODE,
    });
    expect(report).toMatchObject({
      kind: "report",
      report: { riderCode: CODE },
    });
    const junk = parseFareReport({ segmentId: "seg_a", paid: 300, rider: "x" });
    expect(junk.kind === "report" && "riderCode" in junk.report).toBe(false);
    expect(
      parseSuggestion({ kind: "stop", place: "Ago", rider: CODE }),
    ).toMatchObject({ suggestion: { riderCode: CODE } });
  });
});

describe("insertVoterRow", () => {
  const config = {
    url: "https://abcdefghijklmnop.supabase.co",
    secretKey: "sb_secret_x",
  };

  it("saves the row again without the codes if the database does not have their columns yet", async () => {
    const bodies: unknown[] = [];
    const fake = (async (_url: string, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)));
      return new Response(null, { status: bodies.length === 1 ? 400 : 201 });
    }) as typeof fetch;
    const result = await insertVoterRow(
      config,
      "fare_reports",
      { paid_naira: 300, rider_hash: "a".repeat(32) },
      fake,
    );
    expect(result.ok).toBe(true);
    expect(bodies).toEqual([
      { paid_naira: 300, rider_hash: "a".repeat(32) },
      { paid_naira: 300 },
    ]);
  });

  it("does not try twice for other failures", async () => {
    let calls = 0;
    const fake = (async () => {
      calls += 1;
      return new Response(null, { status: 500 });
    }) as unknown as typeof fetch;
    expect(
      (
        await insertVoterRow(
          config,
          "fare_reports",
          { rider_hash: "a".repeat(32) },
          fake,
        )
      ).ok,
    ).toBe(false);
    expect(calls).toBe(1);
  });
});
