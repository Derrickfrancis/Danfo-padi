import { z } from "zod";
import { riderCodeOf, timeBandOf, voterFields, type TimeBand, type VoterFields } from "./fare-report";

// A rider telling us about a stop or a ride we do not have. Nothing one rider sends changes the app
// by itself: the automatic review (src/lib/auto-review.ts) adds it once several riders agree and
// Google Maps confirms the places.

export const MAX_PLACE_CHARS = 80;
export const MAX_SUGGESTION_NOTE_CHARS = 300;
export const MAX_SUGGESTED_FARE = 100_000;
export const VEHICLES = ["keke", "danfo", "korope", "brt", "other"] as const;
export type Vehicle = (typeof VEHICLES)[number];

// Strict: anything extra, or the wrong kind of value, is refused. "website" is the robot trap: a
// person never sees that box, so only a robot fills it.
const SuggestionSchema = z.strictObject({
  kind: z.enum(["stop", "ride"]),
  place: z.string().max(400).optional(), // a stop: its name and where it is
  from: z.string().max(400).optional(), // a ride: where it starts
  to: z.string().max(400).optional(), // and where it goes
  vehicle: z.enum(VEHICLES).optional(),
  fare: z.number().int().min(1).max(MAX_SUGGESTED_FARE).optional(),
  note: z.string().max(1500).optional(),
  website: z.string().max(200).optional(),
  rider: z.string().max(64).optional(), // the phone's random code, used only to tell riders apart
});

export type SuggestionInput = {
  kind: "stop" | "ride";
  place: string | null;
  from: string | null;
  to: string | null;
  vehicle: Vehicle | null;
  fare: number | null;
  note: string | null;
  riderCode?: string; // present only when the phone sent a well-formed code
};

export type ParsedSuggestion =
  | { kind: "suggestion"; suggestion: SuggestionInput }
  | { kind: "bot" }
  | { kind: "invalid" };

// Control characters and repeated spaces go; an empty answer becomes nothing.
function clean(text: string | undefined): string | null {
  if (text === undefined) return null;
  const cleaned = text.replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim();
  return cleaned === "" ? null : cleaned;
}

// Reads what arrived and says what it is. A stop needs a place; a ride needs where it starts and
// where it goes. It never repeats any of it back.
export function parseSuggestion(body: unknown): ParsedSuggestion {
  const parsed = SuggestionSchema.safeParse(body);
  if (!parsed.success) return { kind: "invalid" };
  const d = parsed.data;
  if (d.website !== undefined && d.website.trim() !== "") return { kind: "bot" };

  const place = clean(d.place);
  const from = clean(d.from);
  const to = clean(d.to);
  const note = clean(d.note);
  const riderCode = riderCodeOf(d.rider);
  const rider = riderCode ? { riderCode } : {};
  const tooLong =
    [place, from, to].some((t) => t !== null && t.length > MAX_PLACE_CHARS) ||
    (note !== null && note.length > MAX_SUGGESTION_NOTE_CHARS);
  if (tooLong) return { kind: "invalid" };

  if (d.kind === "stop") {
    if (place === null) return { kind: "invalid" };
    return {
      kind: "suggestion",
      suggestion: { kind: "stop", place, from: null, to: null, vehicle: null, fare: null, note, ...rider },
    };
  }
  if (from === null || to === null || from.toLowerCase() === to.toLowerCase())
    return { kind: "invalid" };
  return {
    kind: "suggestion",
    suggestion: {
      kind: "ride",
      place: null,
      from,
      to,
      vehicle: d.vehicle ?? null,
      fare: d.fare ?? null,
      note,
      ...rider,
    },
  };
}

// Exactly what is saved, and nothing else. A suggestion always starts as "pending".
export type SuggestionRow = VoterFields & {
  kind: "stop" | "ride";
  place: string | null;
  from_place: string | null;
  to_place: string | null;
  vehicle: Vehicle | null;
  fare_naira: number | null;
  note: string | null;
  time_band: TimeBand;
  status: "pending";
};

export function buildSuggestionRow(
  s: SuggestionInput,
  now: Date,
  hashes?: { rider_hash: string | null; network_hash: string | null },
): SuggestionRow {
  return {
    ...voterFields(hashes),
    kind: s.kind,
    place: s.place,
    from_place: s.from,
    to_place: s.to,
    vehicle: s.vehicle,
    fare_naira: s.fare,
    note: s.note,
    time_band: timeBandOf(now),
    status: "pending",
  };
}
