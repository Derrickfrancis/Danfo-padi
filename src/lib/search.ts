import type { Network } from "./domain";
import { findNearbyStops, type NearbyStop, type Point } from "./geo";
import { buildGraph } from "./graph";
import { findJourneys, type Journey } from "./journeys";
import {
  averageFare,
  averageTime,
  rankJourneys,
  type RankedJourney,
} from "./ranking";

// A ranked journey, plus the walk to its first stop and from its last stop.
export type TripOption = RankedJourney & {
  access: NearbyStop; // the stop to walk to first
  egress: NearbyStop; // the stop to get off at, and the walk from it
};

export type SearchOptions = {
  maxWalkMeters?: number; // how far a person will walk to or from a stop
  maxStopsPerEnd?: number; // how many nearby stops to try at each end
};

const DEFAULT_MAX_WALK_METERS = 600;
const DEFAULT_STOPS_PER_END = 5;
const HARD_MAX_STOPS_PER_END = 8; // at most 8 x 8 = 64 pairs to search

// One transfer means two rides. We look for that first. Only when it finds nothing at all
// do we allow a second transfer (three rides), so people are not shown long trips needlessly.
const RIDES_FIRST_TRY = 2;
const RIDES_SECOND_TRY = 3;

// How many of the best trips to show. The cheapest and the fastest are always included too,
// so the Cheapest and Fastest tabs never miss them.
const BEST_SHOWN = 6;

// One possible trip, with the walks at each end.
type Candidate = { journey: Journey; access: NearbyStop; egress: NearbyStop };

// True when `shorter` just stops early on the way to the same place as `longer`.
// That is: longer follows exactly the same legs, then only walks, and it does not
// leave you farther from the destination. Example: riding to Onipan and guessing
// the walk, when the data already has the real walk from Onipan to the hospital.
function isShortcutOf(shorter: Candidate, longer: Candidate): boolean {
  const a = shorter.journey.legs;
  const b = longer.journey.legs;
  if (b.length <= a.length) return false;
  if (!a.every((leg, i) => b[i].id === leg.id)) return false;
  if (!b.slice(a.length).every((leg) => leg.mode === "walk")) return false;
  return longer.egress.walkMinutes <= shorter.egress.walkMinutes;
}

// Picks what to show from a list that is already best first: the best few, plus the
// cheapest and the fastest if they are not already among them.
function chooseShown<T extends RankedJourney>(ranked: readonly T[]): T[] {
  if (ranked.length === 0) return [];
  const shown = ranked.slice(0, BEST_SHOWN);
  const cheapest = ranked.reduce((a, b) =>
    averageFare(b.summary) < averageFare(a.summary) ? b : a,
  );
  const fastest = ranked.reduce((a, b) =>
    averageTime(b.summary) < averageTime(a.summary) ? b : a,
  );
  for (const extra of [cheapest, fastest]) {
    if (!shown.includes(extra)) shown.push(extra);
  }
  return shown;
}

// Finds and ranks every way to get from one place to another.
// It takes the network as an argument, so it works with any data and is easy to test.
export function searchTrips(
  network: Pick<Network, "stops" | "segments">,
  origin: Point,
  destination: Point,
  options: SearchOptions = {},
): TripOption[] {
  const maxWalk = options.maxWalkMeters ?? DEFAULT_MAX_WALK_METERS;
  const requested = options.maxStopsPerEnd ?? DEFAULT_STOPS_PER_END;
  const perEnd = Number.isFinite(requested)
    ? Math.min(Math.max(Math.floor(requested), 1), HARD_MAX_STOPS_PER_END)
    : DEFAULT_STOPS_PER_END;

  const startStops = findNearbyStops(origin, network.stops, maxWalk, perEnd);
  const endStops = findNearbyStops(destination, network.stops, maxWalk, perEnd);
  if (startStops.length === 0 || endStops.length === 0) return [];

  const graph = buildGraph(network.segments);

  // Every way to get between the stops near each end, using at most this many rides.
  function collect(maxRides: number): Map<string, Candidate> {
    const found = new Map<string, Candidate>();
    for (const access of startStops) {
      for (const egress of endStops) {
        if (access.stop.id === egress.stop.id) continue;
        for (const journey of findJourneys(
          graph,
          access.stop.id,
          egress.stop.id,
          { maxRides },
        )) {
          const withWalking: Journey = {
            ...journey,
            extraWalkMinutes: access.walkMinutes + egress.walkMinutes,
          };
          found.set(journey.id, { journey: withWalking, access, egress });
        }
      }
    }
    return found;
  }

  let trips = collect(RIDES_FIRST_TRY);
  if (trips.size === 0) trips = collect(RIDES_SECOND_TRY);

  // Leave out trips that only stop short of another trip that gets you there.
  const candidates = [...trips.values()];
  const kept = candidates.filter(
    (trip) =>
      !candidates.some((other) => other !== trip && isShortcutOf(trip, other)),
  );

  const ranked = rankJourneys(kept.map((trip) => trip.journey));

  return chooseShown(ranked).flatMap((item) => {
    const trip = trips.get(item.journey.id);
    return trip ? [{ ...item, access: trip.access, egress: trip.egress }] : [];
  });
}
