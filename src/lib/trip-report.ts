import { z } from "zod";
import { MAX_PAID_NAIRA, riderCodeOf, voterFields, type VoterFields } from "./fare-report";
import { TRIP_RULES } from "./trip-trace";

// A shared trip, as the phone sends it (src/lib/trip-trace.ts): the stops the directions showed, the
// stops the rider really passed with the minute each was reached, the vehicle and what they paid.
// No position, time of day or address is sent or saved.

export const TRIP_VEHICLES = ["danfo", "korope", "keke", "brt", "mixed", "other"] as const;
export type TripVehicle = (typeof TRIP_VEHICLES)[number];

const STOP_ID = z.string().regex(/^stop_[a-z0-9_]{1,59}$/);

const TripSchema = z.strictObject({
  planned: z.array(STOP_ID).min(2).max(TRIP_RULES.maxStops),
  passed: z
    .array(
      z.strictObject({
        stop: STOP_ID,
        min: z.number().int().min(0).max(TRIP_RULES.maxMinutes),
      }),
    )
    .min(2)
    .max(TRIP_RULES.maxStops),
  vehicle: z.enum(TRIP_VEHICLES),
  paid: z.number().int().min(1).max(MAX_PAID_NAIRA).optional(),
  website: z.string().max(200).optional(),
  rider: z.string().max(64).optional(),
});

export type TripInput = {
  planned: string[];
  passed: { stop: string; min: number }[];
  vehicle: TripVehicle;
  paid: number | null;
  riderCode: string | null;
};

export type ParsedTrip =
  | { kind: "trip"; trip: TripInput }
  | { kind: "bot" }
  | { kind: "invalid" };

// Reads what arrived. Every stop must be one we have, the minutes must not go backwards, and the
// same stop cannot be listed twice in a row.
export function parseTrip(body: unknown, knownStops: ReadonlySet<string>): ParsedTrip {
  const parsed = TripSchema.safeParse(body);
  if (!parsed.success) return { kind: "invalid" };
  const data = parsed.data;
  if (data.website !== undefined && data.website.trim() !== "") return { kind: "bot" };
  const allKnown = [...data.planned, ...data.passed.map((p) => p.stop)].every((id) =>
    knownStops.has(id),
  );
  if (!allKnown) return { kind: "invalid" };
  for (let i = 1; i < data.passed.length; i += 1) {
    if (data.passed[i].min < data.passed[i - 1].min) return { kind: "invalid" };
    if (data.passed[i].stop === data.passed[i - 1].stop) return { kind: "invalid" };
  }
  return {
    kind: "trip",
    trip: {
      planned: data.planned,
      passed: data.passed,
      vehicle: data.vehicle,
      paid: data.paid ?? null,
      riderCode: riderCodeOf(data.rider),
    },
  };
}

// Exactly what is saved. It matches supabase/trip_traces.sql.
export type TripRow = VoterFields & {
  planned_stops: string[];
  passed_stops: string[];
  passed_minutes: number[];
  vehicle: TripVehicle;
  paid_naira: number | null;
  status: "pending";
};

export function buildTripRow(
  trip: TripInput,
  hashes?: { rider_hash: string | null; network_hash: string | null },
): TripRow {
  return {
    ...voterFields(hashes),
    planned_stops: trip.planned,
    passed_stops: trip.passed.map((p) => p.stop),
    passed_minutes: trip.passed.map((p) => p.min),
    vehicle: trip.vehicle,
    paid_naira: trip.paid,
    status: "pending",
  };
}

export type TripOutcome = {
  status: 201 | 400 | 429 | 502 | 503;
  body: { ok: boolean; message: string };
};

const reply = (status: TripOutcome["status"], ok: boolean, message: string): TripOutcome => ({
  status,
  body: { ok, message },
});

// Decides what to do with one shared trip. Nothing the phone sent is repeated back.
export async function handleTrip({
  body,
  allowed,
  knownStops,
  insert,
  hashes,
}: {
  body: unknown;
  allowed: boolean;
  knownStops: ReadonlySet<string>;
  insert: ((row: TripRow) => Promise<boolean>) | null;
  hashes?: (riderCode: string | null) => { rider_hash: string | null; network_hash: string | null };
}): Promise<TripOutcome> {
  if (!allowed) return reply(429, false, "Too many trips. Please wait a few minutes.");
  if (insert === null) return reply(503, false, "Trip sharing is not switched on yet.");
  const parsed = parseTrip(body, knownStops);
  if (parsed.kind === "invalid") return reply(400, false, "That trip could not be read.");
  if (parsed.kind === "bot") return reply(201, true, "Thank you. Your trip was received.");
  const saved = await insert(buildTripRow(parsed.trip, hashes?.(parsed.trip.riderCode)));
  return saved
    ? reply(201, true, "Thank you. Your trip was received.")
    : reply(502, false, "We could not save your trip. Please try again later.");
}
