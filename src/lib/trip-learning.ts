import {
  AUTO_RULES,
  enoughVoters,
  isTooOld,
  modeFor,
  suggestedRideFare,
  type Closed,
  type Voter,
} from "./auto-review";
import { FARE_RULES, fareForTrip } from "./fare-rule";
import { distanceMeters } from "./geo";

// What the nightly review learns from shared trips (src/lib/trip-trace.ts).
//
// A trip is the list of our stops a rider passed. Where two stops follow each other with no ride
// between them in the app, the rider went a way the app does not know. Once 12 different riders,
// from at least 3 networks, went the same new way by the same vehicle, it is added as a line, so
// searches offer it, first when it is faster or cheaper.

export const TRIP_LEARNING = {
  ridersForWay: AUTO_RULES.ridersForRide,
  minRideKmh: 6, // slower than this from stop to stop is walking, not a ride
  roadFactor: 1.3, // roads are about this much longer than a straight line
} as const;

export type TripVote = Voter & {
  id: string;
  created_at: string;
  passed: readonly string[]; // our stops, in the order passed
  minutes: readonly number[]; // the minute each was reached
  vehicle: string;
  paid: number | null;
};

export type LearnedWay = {
  mode: "bus" | "keke";
  vehicle?: string;
  stops: string[];
  riders: number;
  fare: { min: number; max: number } | null; // riders' agreed fare for the whole way, if any
};

type Where = (id: string) => { lat: number; lng: number } | undefined;

const kmAlong = (stops: readonly string[], where: Where) => {
  let meters = 0;
  for (let i = 1; i < stops.length; i += 1) {
    const a = where(stops[i - 1]);
    const b = where(stops[i]);
    if (a && b) meters += distanceMeters(a, b);
  }
  return meters / 1000;
};

// The stretches of a trip the app has no ride for: each a run of two or more stops in a row where
// no ride joins one to the next. They are given as positions in the trip, so minutes can be read.
export function newStretches(
  passed: readonly string[],
  hasRide: (from: string, to: string) => boolean,
): { start: number; end: number }[] {
  const stretches: { start: number; end: number }[] = [];
  let start = -1;
  for (let i = 1; i < passed.length; i += 1) {
    const missing = !hasRide(passed[i - 1], passed[i]);
    if (missing && start < 0) start = i - 1;
    if (!missing && start >= 0) {
      stretches.push({ start, end: i - 1 });
      start = -1;
    }
  }
  if (start >= 0) stretches.push({ start, end: passed.length - 1 });
  return stretches;
}

export function learnFromTrips(
  votes: readonly TripVote[],
  hasRide: (from: string, to: string) => boolean,
  where: Where,
  now: Date,
): { learned: LearnedWay[]; approve: Closed[]; reject: Closed[] } {
  const approve: Closed[] = [];
  const reject: Closed[] = [];
  type Group = {
    mode: "bus" | "keke";
    vehicle?: string;
    stops: string[];
    votes: (TripVote & { fare: number | null })[];
    minutes: number[];
  };
  const groups = new Map<string, Group>();

  for (const vote of votes) {
    if (isTooOld(vote.created_at, now)) {
      reject.push({ id: vote.id, note: "auto: no other rider confirmed it in 90 days" });
      continue;
    }
    const stretches = newStretches(vote.passed, hasRide);
    if (stretches.length === 0) {
      approve.push({ id: vote.id, note: "auto: the app already has this way" });
      continue;
    }
    const m = modeFor(vote.vehicle);
    if (!m) {
      reject.push({ id: vote.id, note: "auto: not one vehicle the review can add" });
      continue;
    }
    let usable = 0;
    for (const { start, end } of stretches) {
      const stops = vote.passed.slice(start, end + 1);
      const km = kmAlong(stops, where) * TRIP_LEARNING.roadFactor;
      const minutes = vote.minutes[end] - vote.minutes[start];
      const walked = minutes >= 2 && km / (minutes / 60) < TRIP_LEARNING.minRideKmh;
      if (walked || km > AUTO_RULES.maxRideKm[m.mode] || km < 0.3) continue;
      usable += 1;
      const key = `${m.mode}|${m.vehicle ?? ""}|${stops.join(">")}`;
      const group = groups.get(key) ?? { ...m, stops, votes: [], minutes: [] };
      // A fare paid counts for the new way only when the whole trip was that way.
      const whole = start === 0 && end === vote.passed.length - 1;
      group.votes.push({ ...vote, fare: whole ? vote.paid : null });
      group.minutes.push(minutes);
      groups.set(key, group);
    }
    if (usable === 0)
      reject.push({ id: vote.id, note: "auto: walked, or too short or long for a ride" });
  }

  const learned: LearnedWay[] = [];
  const used = new Set<string>();
  for (const group of groups.values()) {
    if (!enoughVoters(group.votes, TRIP_LEARNING.ridersForWay)) continue;
    const sorted = [...group.minutes].sort((a, b) => a - b);
    const rule = fareForTrip(
      {
        km: kmAlong(group.stops, where) * TRIP_LEARNING.roadFactor,
        minutes: Math.max(1, sorted[Math.floor(sorted.length / 2)]),
      },
      FARE_RULES.inner,
    );
    const riders = new Set(group.votes.map((v) => v.rider_hash ?? "unknown")).size;
    learned.push({
      mode: group.mode,
      ...(group.vehicle ? { vehicle: group.vehicle } : {}),
      stops: group.stops,
      riders,
      fare: suggestedRideFare(group.votes, rule),
    });
    for (const v of group.votes) used.add(v.id);
  }
  for (const id of used) approve.push({ id, note: "auto: added to the app" });
  return { learned, approve, reject };
}
