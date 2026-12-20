import { describe, expect, it } from "vitest";
import { buildSuggestionRow, parseSuggestion } from "./suggestion";
import { suggestionBody, type SuggestionDraft } from "./suggestion-client";
import { formatSuggestions, parseSuggestionRecords } from "./suggestion-review";

describe("parseSuggestion", () => {
  it("accepts a ride with where it starts and goes, and tidies the text", () => {
    expect(
      parseSuggestion({ kind: "ride", from: "  Iyana   Isolo ", to: "Mile 2", vehicle: "danfo", fare: 500 }),
    ).toEqual({
      kind: "suggestion",
      suggestion: { kind: "ride", place: null, from: "Iyana Isolo", to: "Mile 2", vehicle: "danfo", fare: 500, note: null },
    });
  });

  it("accepts a stop with a place, and drops ride-only fields", () => {
    const parsed = parseSuggestion({ kind: "stop", place: "Ijesha, by the bridge", note: "busy" });
    expect(parsed).toEqual({
      kind: "suggestion",
      suggestion: { kind: "stop", place: "Ijesha, by the bridge", from: null, to: null, vehicle: null, fare: null, note: "busy" },
    });
  });

  it("refuses anything incomplete, too long, the same both ends, or with extra fields", () => {
    const bad: unknown[] = [
      null,
      { kind: "stop" },
      { kind: "ride", from: "A" },
      { kind: "ride", from: "Oshodi", to: "oshodi" },
      { kind: "stop", place: "x".repeat(81) },
      { kind: "stop", place: "A", note: "x".repeat(301) },
      { kind: "ride", from: "A", to: "B", fare: 0 },
      { kind: "ride", from: "A", to: "B", vehicle: "plane" },
      { kind: "stop", place: "A", phone: "0800" },
    ];
    for (const body of bad) expect(parseSuggestion(body).kind).toBe("invalid");
  });

  it("spots a robot that filled in the hidden box", () => {
    expect(parseSuggestion({ kind: "stop", place: "A", website: "spam.example" })).toEqual({ kind: "bot" });
  });

  it("saves exactly the fields of the table, as pending", () => {
    const parsed = parseSuggestion({ kind: "ride", from: "A", to: "B" });
    if (parsed.kind !== "suggestion") throw new Error("expected a suggestion");
    expect(buildSuggestionRow(parsed.suggestion, new Date("2026-12-20T07:00:00Z"))).toEqual({
      kind: "ride", place: null, from_place: "A", to_place: "B", vehicle: null,
      fare_naira: null, note: null, time_band: "morning_rush", status: "pending",
    });
  });
});

describe("suggestionBody", () => {
  const draft: SuggestionDraft = { kind: "ride", place: "ignored", from: " A ", to: "B", vehicle: "", fare: "₦400", note: "", website: "" };
  it("sends only what the chosen kind needs", () => {
    expect(suggestionBody(draft)).toEqual({ kind: "ride", from: "A", to: "B", fare: 400 });
    expect(suggestionBody({ ...draft, kind: "stop", place: "Ijesha" })).toEqual({ kind: "stop", place: "Ijesha" });
    expect(suggestionBody({ ...draft, to: "  " })).toBeNull();
  });
});

describe("suggestion review", () => {
  const row = {
    id: "3f2a91bc-0000-4000-8000-000000000000",
    created_at: "2026-12-20T10:00:00Z",
    kind: "ride", place: null, from_place: "Iyana Isolo", to_place: "Mile 2\u001b[31m",
    vehicle: "danfo", fare_naira: 500, note: null, time_band: "midday", status: "pending",
  };
  it("keeps good rows, counts bad ones, and prints rider text safely", () => {
    const { records, skipped } = parseSuggestionRecords([row, { id: "nope" }]);
    expect(skipped).toBe(1);
    const text = formatSuggestions(records).join("\n");
    expect(text).toContain("3f2a91bc");
    expect(text).toContain("Iyana Isolo -> Mile 2");
    expect(text).not.toContain("\u001b");
  });
});
