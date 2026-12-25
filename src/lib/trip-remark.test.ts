import { describe, expect, it } from "vitest";
import { remarkBody, sendRemark } from "./remark-client";
import { buildRemarkRow, handleRemark, parseRemark, type RemarkRow } from "./trip-remark";

const known = new Set(["stop_a", "stop_b"]);

describe("parseRemark", () => {
  it("reads a rating with a tidied comment and the two end stops", () => {
    const parsed = parseRemark(
      { rating: "good", comment: "  Fare  went\nup ", from: "stop_a", to: "stop_b" },
      known,
    );
    expect(parsed).toEqual({
      kind: "remark",
      remark: { rating: "good", comment: "Fare went up", from: "stop_a", to: "stop_b", riderCode: null },
    });
  });

  it("accepts a rating alone, and turns an empty comment into nothing", () => {
    const parsed = parseRemark({ rating: "bad", comment: "   " }, known);
    expect(parsed.kind === "remark" && parsed.remark.comment).toBeNull();
  });

  it("refuses unknown ratings, unknown stops, extra fields and long comments", () => {
    expect(parseRemark({ rating: "great" }, known).kind).toBe("invalid");
    expect(parseRemark({ rating: "good", from: "stop_zz" }, known).kind).toBe("invalid");
    expect(parseRemark({ rating: "good", name: "x" }, known).kind).toBe("invalid");
    expect(parseRemark({ rating: "good", comment: "a".repeat(281) }, known).kind).toBe("invalid");
  });

  it("spots the robot trap", () => {
    expect(parseRemark({ rating: "good", website: "spam" }, known).kind).toBe("bot");
  });
});

describe("handleRemark", () => {
  it("saves exactly the row and says thank you", async () => {
    const rows: RemarkRow[] = [];
    const outcome = await handleRemark({
      body: { rating: "okay", from: "stop_a" },
      allowed: true,
      knownStops: known,
      insert: async (row) => (rows.push(row), true),
    });
    expect(outcome.status).toBe(201);
    expect(rows).toEqual([{ rating: "okay", comment: null, from_stop: "stop_a", to_stop: null }]);
  });

  it("refuses when rate limited or switched off, and saves nothing for a robot", async () => {
    const insert = async () => true;
    const body = { rating: "good" };
    expect((await handleRemark({ body, allowed: false, knownStops: known, insert })).status).toBe(429);
    expect((await handleRemark({ body, allowed: true, knownStops: known, insert: null })).status).toBe(503);
    let saved = false;
    const bot = await handleRemark({
      body: { rating: "good", website: "x" },
      allowed: true,
      knownStops: known,
      insert: async () => (saved = true),
    });
    expect(bot.status).toBe(201);
    expect(saved).toBe(false);
  });

  it("adds the scrambled codes only when there are some", () => {
    const remark = { rating: "good" as const, comment: null, from: null, to: null, riderCode: null };
    expect(buildRemarkRow(remark, { rider_hash: "a".repeat(32), network_hash: null })).toEqual({
      rider_hash: "a".repeat(32),
      rating: "good",
      comment: null,
      from_stop: null,
      to_stop: null,
    });
  });
});

describe("remark client", () => {
  const draft = { rating: "good" as const, comment: " ok ", from: "stop_a", to: null, website: "" };

  it("sends only what is filled in", () => {
    expect(remarkBody(draft)).toEqual({ rating: "good", comment: "ok", from: "stop_a" });
    expect(remarkBody({ ...draft, comment: "" })).toEqual({ rating: "good", from: "stop_a" });
  });

  it("reads the result from the status number", async () => {
    const answer = (status: number) => async () => new Response(null, { status });
    expect(await sendRemark(draft, answer(201))).toEqual({ ok: true });
    expect(await sendRemark(draft, answer(429))).toEqual({ ok: false, reason: "rate_limited" });
    expect(await sendRemark(draft, answer(503))).toEqual({ ok: false, reason: "switched_off" });
    expect(await sendRemark(draft, answer(400))).toEqual({ ok: false, reason: "bad_request" });
    expect(await sendRemark(draft, answer(500))).toEqual({ ok: false, reason: "server_error" });
    expect(
      await sendRemark(draft, async () => {
        throw new Error("offline");
      }),
    ).toEqual({ ok: false, reason: "network" });
  });
});
