import type { Network, Segment, Stop } from "./domain";
import {
  distanceMeters,
  findNearbyStops,
  type NearbyStop,
  type Point,
} from "./geo";
import { buildGraph } from "./graph";
import { findJourneys, type Journey } from "./journeys";
import {
  averageFare,
  averageTime,
  beats,
  rankJourneys,
  type RankedJourney,
} from "./ranking";
import { summarizeJourney } from "./summary";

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

// Stops this close together count as one place, an "axis". Nobody walks or rides between
// two stops this close, so a trip that does is just clutter.
const SAME_AXIS_METERS = 300;

// Riders often have several ways to the same place (to Yaba from Isolo: through Mushin, through
// Oshodi, or through Ilasa to Ojuelegba), so every way with up to four rides (three changes) is
// gathered and offered, not only the one with the fewest changes. Trips that another trip beats on
// cost, time and changes all at once are still left out. Each number of rides is searched on its own,
// so the many long trips can never crowd out the short ones.
const RIDE_COUNTS = [2, 3, 4] as const;
// How many trips to collect between each pair of stops, for each number of rides.
const JOURNEYS_PER_PAIR = 50;

// How many of the best trips to show. The cheapest and the fastest are always included too,
// so the Cheapest and Fastest tabs never miss them.
const BEST_SHOWN = 6;

// A trip that another one beats is still offered when it goes a different way (changes buses at
// different places), so riders can choose the road they know, but not when it is a silly detour:
// more than twice the cheapest fare, or 40% longer than the quickest trip.
const OTHER_WAY_LIMITS = { fare: 2, time: 1.4 } as const;

// About how long a rider waits for the next vehicle when they change.
const CHANGE_WAIT_MINUTES = 10;

// One possible trip, with the walks at each end.
type Candidate = { journey: Journey; access: NearbyStop; egress: NearbyStop };

// The ids of every stop within walking-neighbour distance of the stop nearest to a person.
function axisAround(head: NearbyStop, stops: readonly Stop[]): Set<string> {
  const ids = new Set<string>();
  for (const stop of stops) {
    if (distanceMeters(head.stop, stop) <= SAME_AXIS_METERS) ids.add(stop.id);
  }
  return ids;
}

// Every stop a trip passes through, in order, from where it starts to where it ends.
function stopsVisited(trip: Candidate): string[] {
  return [
    trip.access.stop.id,
    ...trip.journey.legs.map((leg) => leg.to_stop_id),
  ];
}

// A trip is pointless if it comes back to the place you started (you could have started there),
// or if it passes through the place you are heading for and carries on (you could have got off).
function isPointless(
  trip: Candidate,
  startAxis: ReadonlySet<string>,
  endAxis: ReadonlySet<string>,
): boolean {
  const visited = stopsVisited(trip);
  const returnsToStart = visited.slice(1).some((id) => startAxis.has(id));
  const passesTheEnd = visited.slice(0, -1).some((id) => endAxis.has(id));
  return returnsToStart || passesTheEnd;
}

// What a trip really is, ignoring which stop of the start or end axis it uses: the same
// kind of vehicle between the same places. Trips with the same signature are variants of one trip.
function signature(
  trip: Candidate,
  startAxis: ReadonlySet<string>,
  endAxis: ReadonlySet<string>,
): string {
  const place = (id: string) =>
    startAxis.has(id) ? "start" : endAxis.has(id) ? "end" : id;
  return trip.journey.legs
    .map(
      (leg) =>
        `${leg.mode}:${place(leg.from_stop_id)}>${place(leg.to_stop_id)}`,
    )
    .join("|");
}

const walkingMeters = (trip: Candidate) =>
  trip.access.meters + trip.egress.meters;

// Removes pointless trips. Where the same trip is offered from several stops of the same place
// (for example from NNPC and from Isolo market, which are 7 m apart), keeps only the one that
// needs the least walking. Different rides between the very same two stops are all kept.
function tidy(
  found: Map<string, Candidate>,
  startAxis: ReadonlySet<string>,
  endAxis: ReadonlySet<string>,
): Map<string, Candidate> {
  const groups = new Map<string, Candidate[]>();
  for (const trip of found.values()) {
    if (isPointless(trip, startAxis, endAxis)) continue;
    const key = signature(trip, startAxis, endAxis);
    const group = groups.get(key);
    if (group) group.push(trip);
    else groups.set(key, [trip]);
  }

  const kept: Candidate[] = [];
  for (const group of groups.values()) {
    const lead = group.reduce((a, b) =>
      walkingMeters(b) < walkingMeters(a) ||
      (walkingMeters(b) === walkingMeters(a) && b.journey.id < a.journey.id)
        ? b
        : a,
    );
    kept.push(
      ...group.filter(
        (trip) =>
          trip.access.stop.id === lead.access.stop.id &&
          trip.egress.stop.id === lead.egress.stop.id,
      ),
    );
  }
  return new Map(kept.map((trip) => [trip.journey.id, trip]));
}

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

  // The stop nearest each end is the "head" of its axis. Everything close to it counts as the same place.
  const startAxis = axisAround(startStops[0], network.stops);
  const endAxis = axisAround(endStops[0], network.stops);

  const graph = buildGraph(network.segments);

  // The places a trip changes vehicle, in order. Stops a few steps apart count as one place, so the
  // same change at NNPC or at Isolo market (7 m apart) is the same way.
  const placeIds = new Map<string, string>();
  const placeOf = (stopId: string): string => {
    const known = placeIds.get(stopId);
    if (known) return known;
    const here = network.stops.find((stop) => stop.id === stopId);
    const place = here
      ? network.stops
          .filter((stop) => distanceMeters(here, stop) <= SAME_AXIS_METERS)
          .map((stop) => stop.id)
          .sort()[0]
      : stopId;
    placeIds.set(stopId, place);
    return place;
  };
  // A change of vehicle nobody would make: two rides of one kind (bus then bus) where one ride of
  // that kind goes straight from the first stop to the last for no more money and no more time, such
  // as leaving the Festac to Yaba bus at Iponri for another bus to Yaba. Changing also means waiting
  // for the next bus (CHANGE_WAIT_MINUTES). A direct ride that costs more, or takes longer even then,
  // does not count: changing may then be the cheaper or quicker way.
  const ridesBetween = new Map<string, Segment[]>();
  for (const segment of network.segments) {
    if (segment.mode === "walk") continue;
    const key = `${segment.mode}|${segment.from_stop_id}|${segment.to_stop_id}`;
    ridesBetween.set(key, [...(ridesBetween.get(key) ?? []), segment]);
  }
  const middle = (low: number, high: number) => (low + high) / 2;
  const needlessChange = (trip: Candidate) => {
    const rides = trip.journey.legs.filter((leg) => leg.mode !== "walk");
    return rides.some((leg, i) => {
      const next = rides[i + 1];
      if (next === undefined || next.from_stop_id !== leg.to_stop_id) return false;
      if (next.mode !== leg.mode) return false;
      const fare =
        middle(leg.fare_min ?? 0, leg.fare_max ?? 0) +
        middle(next.fare_min ?? 0, next.fare_max ?? 0);
      const time =
        middle(leg.time_min, leg.time_max) + middle(next.time_min, next.time_max);
      return (ridesBetween.get(`${leg.mode}|${leg.from_stop_id}|${next.to_stop_id}`) ?? []).some(
        (one) =>
          middle(one.fare_min ?? 0, one.fare_max ?? 0) <= fare &&
          middle(one.time_min, one.time_max) <= time + CHANGE_WAIT_MINUTES,
      );
    });
  };
  const wayOf = (trip: Candidate) =>
    trip.journey.legs
      .slice(0, -1)
      .filter((leg) => leg.mode !== "walk")
      .map((leg) => placeOf(leg.to_stop_id))
      .join(">");

  // Every sensible way to get between the stops near each end, using at most this many rides.
  function collect(maxRides: number): Map<string, Candidate> {
    const found = new Map<string, Candidate>();
    for (const access of startStops) {
      for (const egress of endStops) {
        if (access.stop.id === egress.stop.id) continue;
        for (const journey of findJourneys(
          graph,
          access.stop.id,
          egress.stop.id,
          // Room for a walk at each end and one between rides, whatever the number of rides.
          { maxRides, maxLegs: maxRides + 2, maxJourneys: JOURNEYS_PER_PAIR },
        )) {
          const withWalking: Journey = {
            ...journey,
            extraWalkMinutes: access.walkMinutes + egress.walkMinutes,
          };
          found.set(journey.id, { journey: withWalking, access, egress });
        }
      }
    }
    return tidy(found, startAxis, endAxis);
  }

  const trips = new Map<string, Candidate>();
  for (const rides of RIDE_COUNTS)
    for (const [id, trip] of collect(rides)) trips.set(id, trip);

  // Leave out trips that only stop short of another trip that gets you there.
  const candidates = [...trips.values()];
  const kept = candidates.filter(
    (trip) =>
      !needlessChange(trip) &&
      !candidates.some((other) => other !== trip && isShortcutOf(trip, other)),
  );

  // Leave out trips that another trip beats on cost, time and changes all at once, unless they go
  // a different way. The cheapest, the fastest and the best overall can never be beaten.
  const measured = kept.map((trip) => ({
    trip,
    summary: summarizeJourney(trip.journey),
  }));
  const unbeaten = measured.filter(
    (mine) =>
      !measured.some(
        (other) => other !== mine && beats(other.summary, mine.summary),
      ),
  );
  const cheapestFare = Math.min(...measured.map((m) => averageFare(m.summary)));
  const quickestTime = Math.min(...measured.map((m) => averageTime(m.summary)));
  const waysShown = new Set(unbeaten.map((m) => wayOf(m.trip)));
  // The best of each other way: the one with the lowest fare and time compared with the best of all.
  const otherWays = new Map<string, (typeof measured)[number]>();
  const cost = (m: (typeof measured)[number]) =>
    averageFare(m.summary) / Math.max(cheapestFare, 1) +
    averageTime(m.summary) / Math.max(quickestTime, 1);
  for (const m of measured) {
    const way = wayOf(m.trip);
    if (waysShown.has(way)) continue;
    if (averageFare(m.summary) > cheapestFare * OTHER_WAY_LIMITS.fare) continue;
    if (averageTime(m.summary) > quickestTime * OTHER_WAY_LIMITS.time) continue;
    const held = otherWays.get(way);
    if (!held || cost(m) < cost(held)) otherWays.set(way, m);
  }
  const worthShowing = [...unbeaten, ...otherWays.values()].map(
    (entry) => entry.trip,
  );

  const ranked = rankJourneys(worthShowing.map((trip) => trip.journey));

  return chooseShown(ranked).flatMap((item) => {
    const trip = trips.get(item.journey.id);
    return trip ? [{ ...item, access: trip.access, egress: trip.egress }] : [];
  });
}
