import { distanceMeters } from "./geo";
import type { Fix } from "./location-tracker";

// Trip sharing, on the phone. While a rider who said yes follows step-by-step directions, each new
// position is matched to the nearest bus stop and only the stops passed are kept, with the minute
// each was reached. The position itself is never kept or sent: what leaves the phone is a list of
// stop names and minutes, and only if the rider presses Send at the end.

export const TRIP_RULES = {
  passMeters: 150, // a position this close to a stop counts as passing it
  maxAccuracyMeters: 100, // positions vaguer than this are ignored
  maxStops: 60, // a trip longer than this stops recording
  maxMinutes: 600,
} as const;

export type TraceStop = { id: string; lat: number; lng: number };
export type PassedStop = { stop: string; min: number };
export type TripLog = { startedAt: number; passed: PassedStop[] };

export const newTripLog = (now: number): TripLog => ({
  startedAt: now,
  passed: [],
});

function nearest(fix: Fix, stops: readonly TraceStop[]): TraceStop | null {
  let best: TraceStop | null = null;
  let bestMeters: number = TRIP_RULES.passMeters;
  for (const stop of stops) {
    const meters = distanceMeters(fix, stop);
    if (meters <= bestMeters) {
      best = stop;
      bestMeters = meters;
    }
  }
  return best;
}

// Adds a position to the log, if it is at a stop not just passed. A position that jumps back to the
// stop before the last one is GPS wobble between two close stops, so the last one is taken back.
export function addFix(
  log: TripLog,
  fix: Fix,
  now: number,
  stops: readonly TraceStop[],
): TripLog {
  if (fix.accuracy > TRIP_RULES.maxAccuracyMeters) return log;
  if (log.passed.length >= TRIP_RULES.maxStops) return log;
  const min = Math.floor((now - log.startedAt) / 60_000);
  if (min < 0 || min > TRIP_RULES.maxMinutes) return log;
  const stop = nearest(fix, stops);
  if (!stop) return log;
  const passed = log.passed;
  const last = passed[passed.length - 1];
  if (last?.stop === stop.id) return log;
  if (passed.length >= 2 && passed[passed.length - 2].stop === stop.id)
    return { ...log, passed: passed.slice(0, -1) };
  return { ...log, passed: [...passed, { stop: stop.id, min }] };
}

// A trip worth sending passed at least two different stops.
export const canShare = (log: TripLog) => log.passed.length >= 2;

// Only the stops near the trip go to the phone: those within this distance of any stop on it.
export function stopsNearTrip<S extends TraceStop>(
  allStops: readonly S[],
  tripStops: readonly TraceStop[],
  meters = 3000,
): S[] {
  return allStops.filter((stop) =>
    tripStops.some((on) => distanceMeters(stop, on) <= meters),
  );
}
