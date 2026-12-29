// Adds the rides listed in scripts/rule-rides.json to the route data, priced by the fare rule.
//
//   npm run price-rides
//
// "rides" are one ride between two stops, both ways. "corridors" are one line with several stops in
// order (such as the expressway bus from Oshodi to Mile 2): it becomes a route each way, with a ride
// between every two stops on it, so you can get on and off anywhere along it.
//
// For each ride it asks Google how far and how long the drive is, works out the fare with
// src/lib/fare-rule.ts, and writes the routes, their stops and the rides. Every ride it
// writes is marked "sample", so riders see "Sample estimate, not yet verified". It never changes a
// ride that came from a survey or a rider report. Run it again after changing the rule or a pin.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Route, RouteStop, Segment, Stop } from "../src/lib/domain";
import {
  FARE_RULES,
  fareForTrip,
  rideMinutes,
  type RoadKind,
} from "../src/lib/fare-rule";
import { distanceMeters } from "../src/lib/geo";
import { checkNetwork } from "../src/lib/network-checks";
import { driveTime, googleKey } from "./google";

// "vehicle" is optional: the name riders use when it is not the plain mode, such as "korope" for
// the small buses. It goes in the description, so riders know what to look for. "road" is optional
// too: "expressway" prices the ride by the cheaper expressway rule, and anything else, or none, by the
// inner-road rule (see src/lib/fare-rule.ts).
type LoadAt = Record<string, { lat: number; lng: number }>;

type Plan = {
  rides: {
    mode: "bus" | "keke";
    vehicle?: string;
    road?: RoadKind;
    from: string;
    to: string;
    // Where the ride loads at a stop, when that is not the stop's pin: a keke park inside an estate
    // gate, say, while the pin is on the expressway outside. Only the distance uses it.
    loadAt?: LoadAt;
  }[];
  corridors?: {
    mode: "bus" | "keke";
    vehicle?: string;
    road?: RoadKind;
    stops: string[];
    loadAt?: LoadAt; // as for rides: where the line loads at a stop whose pin a car cannot reach
  }[];
};

const root = process.cwd();
const dataPath = (name: string) => join(root, "src/data", `${name}.json`);
const read = <T>(name: string): T =>
  JSON.parse(readFileSync(dataPath(name), "utf8")) as T;
const write = (name: string, value: unknown) =>
  writeFileSync(dataPath(name), `${JSON.stringify(value, null, 2)}\n`);

const shortId = (stopId: string) => stopId.replace(/^stop_/, "");

// A drive this many times longer than a straight line is taken to be a loop (as in road-shapes).
const LOOP_RATIO = 1.6;
// Roads between two stops next to each other on a line are about this much longer than a straight line.
const NEXT_STOP_ROAD_FACTOR = 1.35;
const MAX_SPEED_MPS = 40_000 / 3600;

type Fare = { min: number; max: number };

async function main(): Promise<number> {
  const plan = JSON.parse(
    readFileSync(join(root, "scripts/rule-rides.json"), "utf8"),
  ) as Plan;
  const stops = read<Stop[]>("stops");
  let routes = read<Route[]>("routes");
  let routeStops = read<RouteStop[]>("route-stops");
  let segments = read<Segment[]>("segments");
  const stopById = new Map(stops.map((stop) => [stop.id, stop]));
  const key = googleKey();

  const added: string[] = [];
  // Rides already written by this run. Where two lines share a stretch (a long line that runs along
  // a shorter one), the line listed first in rule-rides.json keeps it, so adding a line never
  // changes the fare or the name of a ride that was already there.
  const written = new Set<string>();
  const drives = new Map<string, { seconds: number; meters: number }>();
  // One-way streets and flyovers can send a car on a long loop in one direction only, which a
  // danfo driver would not do. So both directions use the shorter of the two drives.
  async function shorterDrive(aId: string, bId: string, loadAt?: LoadAt) {
    const a = loadAt?.[aId] ?? stopById.get(aId)!;
    const b = loadAt?.[bId] ?? stopById.get(bId)!;
    const pairKey = [`${a.lat},${a.lng}`, `${b.lat},${b.lng}`].sort().join("|");
    const known = drives.get(pairKey);
    if (known) return known;
    const there = await driveTime(key, a, b);
    const back = await driveTime(key, b, a);
    const drive = there.seconds <= back.seconds ? there : back;
    drives.set(pairKey, drive);
    return drive;
  }
  const label = (vehicle?: string) =>
    vehicle && /^[a-z ]{1,20}$/i.test(vehicle) ? ` (${vehicle})` : "";
  // A ride is kept as it is if it, or another ride between the same two stops by the same kind of
  // vehicle, came from a survey or a rider report.
  const hasRealFare = (fromId: string, toId: string, mode: string) =>
    segments.some(
      (s) =>
        s.source !== "sample" &&
        s.mode === mode &&
        s.from_stop_id === fromId &&
        s.to_stop_id === toId,
    );

  async function priceRide(
    fromId: string,
    toId: string,
    mode: "bus" | "keke",
    routeId: string,
    description: string,
    road: RoadKind | undefined,
    along?: { seconds: number; meters: number }, // the distance along a corridor, when known
    mirror?: Segment, // the surveyed ride the other way, whose fare and time are copied
    // Real fares on the same line: the dearest for a shorter stretch inside this ride (floor) and
    // the cheapest for a longer ride that holds it (ceiling).
    bounds?: { floor?: Fare; ceiling?: Fare },
  ) {
    const rule =
      road === "expressway" ? FARE_RULES.expressway : FARE_RULES.inner;
    const segmentId = `seg_${mode}_${shortId(fromId)}_${shortId(toId)}`;
    const existing = segments.find((segment) => segment.id === segmentId);
    if (existing && existing.source !== "sample") {
      console.log(`Kept ${segmentId}: it has a ${existing.source} fare.`);
      return;
    }
    if (hasRealFare(fromId, toId, mode)) {
      console.log(
        `Kept the surveyed ${mode} from ${shortId(fromId)} to ${shortId(toId)}.`,
      );
      return;
    }
    if (written.has(segmentId)) return;
    written.add(segmentId);
    const drive = along ?? (await shorterDrive(fromId, toId));
    const time = mirror
      ? { min: mirror.time_min, max: mirror.time_max }
      : rideMinutes(drive.seconds);
    const ruleFare = mirror
      ? { min: mirror.fare_min, max: mirror.fare_max }
      : fareForTrip({ km: drive.meters / 1000, minutes: time.min }, rule);
    // Riding further on the same bus never costs less than a shorter stretch that riders priced,
    // and a shorter ride never costs more than a longer one that they priced.
    let fare = ruleFare;
    const { floor, ceiling } = bounds ?? {};
    if (floor)
      fare = {
        min: Math.max(fare.min, floor.min),
        max: Math.max(fare.max, floor.max),
      };
    if (ceiling)
      fare = {
        min: Math.min(fare.min, ceiling.min),
        max: Math.min(fare.max, ceiling.max),
      };
    // Riders' prices can disagree; then the range is kept the right way round.
    if (fare.min > fare.max) fare = { min: fare.max, max: fare.max };
    segments = segments.filter((segment) => segment.id !== segmentId);
    segments.push({
      id: segmentId,
      route_id: routeId,
      from_stop_id: fromId,
      to_stop_id: toId,
      mode,
      description,
      time_min: time.min,
      time_max: time.max,
      fare_type: fare.min === fare.max ? "fixed" : "range",
      fare_min: fare.min,
      fare_max: fare.max,
      source: "sample",
      confidence: "sample",
    });
    const price =
      (fare.min === fare.max ? `₦${fare.min}` : `₦${fare.min}-${fare.max}`) +
      (mirror
        ? " (copied from the surveyed ride back)"
        : road === "expressway"
          ? " (expressway)"
          : "");
    added.push(
      `  ${description.padEnd(52)} ${(drive.meters / 1000).toFixed(1)} km  ${time.min}-${time.max} min  ${price}`,
    );
  }

  // How far the bus goes between two stops on a line. Google's direct drive is used when it is close
  // to a straight line. Otherwise the car may be looping round a flyover or the other carriageway, so
  // the line's other stops give answers too, and the shortest wins: from a stop further back, the
  // drive to the far stop minus the drive to the near one, or the drives through a stop in between.
  const alongKnown = new Map<string, Promise<{ seconds: number; meters: number }>>();
  function alongLine(
    order: string[],
    i: number,
    j: number,
    loadAt?: LoadAt,
  ): Promise<{ seconds: number; meters: number }> {
    const id = `${order.join(">")}|${i}|${j}|${JSON.stringify(loadAt ?? null)}`;
    let known = alongKnown.get(id);
    if (!known) {
      known = measureAlongLine(order, i, j, loadAt);
      alongKnown.set(id, known);
    }
    return known;
  }

  async function measureAlongLine(
    order: string[],
    i: number,
    j: number,
    loadAt?: LoadAt,
  ) {
    const a = stopById.get(order[i])!;
    const b = stopById.get(order[j])!;
    const straight = distanceMeters(a, b);
    // Two stops next to each other on the line: the bus just drives on along the road between them.
    // If Google's drive loops even so, a pin is on the far carriageway, and the straight distance
    // with a little for bends is nearer the truth than the loop.
    const hop = async (x: number, y: number) => {
      const drive = await shorterDrive(order[x], order[y], loadAt);
      if (Math.abs(y - x) !== 1) return drive;
      const line = distanceMeters(stopById.get(order[x])!, stopById.get(order[y])!);
      if (drive.meters <= line * LOOP_RATIO) return drive;
      const meters = Math.round(line * NEXT_STOP_ROAD_FACTOR);
      return { meters, seconds: Math.max(drive.seconds * (meters / drive.meters), meters / MAX_SPEED_MPS) };
    };
    const direct = await hop(i, j);
    // A drive close to the straight line is the road itself. A longer one may still hide a turn
    // round the far carriageway, so the line's own stops are tried as well, and the shorter wins.
    if (direct.meters <= straight * NEXT_STOP_ROAD_FACTOR) return direct;
    const options: { seconds: number; meters: number }[] = [];
    for (let k = 0; k < order.length; k += 1) {
      if (k >= i && k <= j) continue; // only stops beyond either end help
      const near = k < i ? a.id : b.id;
      const far = k < i ? b.id : a.id;
      const toFar = await shorterDrive(order[k], far, loadAt);
      const toNear = await shorterDrive(order[k], near, loadAt);
      const meters = toFar.meters - toNear.meters;
      // Roads are never straight, and a bus does not average more than about 40 km/h here.
      if (meters < straight * 1.15 || meters >= direct.meters) continue;
      options.push({
        meters,
        seconds: Math.max(
          toFar.seconds - toNear.seconds,
          meters / MAX_SPEED_MPS,
        ),
      });
    }
    // The bus passes the stops in between, so the drive through one of them is also the line's own
    // road. This is what finds the length of a whole line, which has no stops beyond its ends.
    for (let k = i + 1; k < j; k += 1) {
      // Each piece is measured the same way, so a loop inside a piece does not spoil the total.
      const first = k === i + 1 ? await hop(i, k) : await alongLine(order, i, k, loadAt);
      const second = j === k + 1 ? await hop(k, j) : await alongLine(order, k, j, loadAt);
      const meters = first.meters + second.meters;
      // Two real drives added up are never shorter than the straight line, and an expressway can be
      // nearly straight, so only a longer total is ruled out here.
      if (meters >= direct.meters) continue;
      options.push({ meters, seconds: first.seconds + second.seconds });
    }
    return options.reduce(
      (best, o) => (o.meters < best.meters ? o : best),
      direct,
    );
  }

  function setRoute(
    routeId: string,
    name: string,
    mode: "bus" | "keke",
    order: string[],
  ) {
    routes = routes.filter((route) => route.id !== routeId);
    routeStops = routeStops.filter((stop) => stop.route_id !== routeId);
    routes.push({ id: routeId, name, mode });
    order.forEach((stop_id, sequence) =>
      routeStops.push({ route_id: routeId, stop_id, sequence }),
    );
  }

  const unknown = [
    ...plan.rides.flatMap((ride) => [ride.from, ride.to]),
    ...(plan.corridors ?? []).flatMap((c) => c.stops),
  ].find((id) => !stopById.has(id));
  if (unknown) {
    console.error(`Unknown stop in rule-rides.json: ${unknown}`);
    return 1;
  }

  for (const ride of plan.rides) {
    for (const [fromId, toId] of [
      [ride.from, ride.to],
      [ride.to, ride.from],
    ]) {
      if (hasRealFare(fromId, toId, ride.mode)) {
        console.log(
          `Kept the surveyed ${ride.mode} from ${shortId(fromId)} to ${shortId(toId)}.`,
        );
        continue;
      }
      const routeId = `route_${ride.mode}_${shortId(fromId)}_${shortId(toId)}`;
      const description = `${stopById.get(fromId)!.name} to ${stopById.get(toId)!.name}${label(ride.vehicle)}`;
      // When the ride the other way was surveyed, its fare and time are a better guess than the rule.
      const surveyedBack = segments.find(
        (s) =>
          s.source !== "sample" &&
          s.mode === ride.mode &&
          s.from_stop_id === toId &&
          s.to_stop_id === fromId,
      );
      setRoute(routeId, description, ride.mode, [fromId, toId]);
      const along = ride.loadAt
        ? await shorterDrive(fromId, toId, ride.loadAt)
        : undefined;
      await priceRide(
        fromId,
        toId,
        ride.mode,
        routeId,
        description,
        ride.road,
        along,
        surveyedBack,
      );
    }
  }

  for (const corridor of plan.corridors ?? []) {
    for (const order of [corridor.stops, [...corridor.stops].reverse()]) {
      const first = stopById.get(order[0])!;
      const last = stopById.get(order[order.length - 1])!;
      const routeId = `route_${corridor.mode}_${shortId(first.id)}_${shortId(last.id)}`;
      const lineName = `${first.name} to ${last.name}${label(corridor.vehicle)}`;
      setRoute(routeId, lineName, corridor.mode, order);
      for (let i = 0; i < order.length; i += 1) {
        for (let j = i + 1; j < order.length; j += 1) {
          const from = stopById.get(order[i])!;
          const to = stopById.get(order[j])!;
          const description =
            i === 0 && j === order.length - 1
              ? lineName
              : `${from.name} to ${to.name} (${lineName} line)`;
          const along = await alongLine(order, i, j, corridor.loadAt);
          // Real fares for a shorter stretch inside this ride, on the same line and direction.
          // Real fares on this line and direction, other than this very ride.
          const real = segments
            .map((s) => ({
              s,
              a: order.indexOf(s.from_stop_id),
              b: order.indexOf(s.to_stop_id),
            }))
            .filter(
              ({ s, a, b }) =>
                s.source !== "sample" &&
                s.mode === corridor.mode &&
                a >= 0 &&
                a < b &&
                !(a === i && b === j),
            );
          const inside = real
            .filter(({ a, b }) => a >= i && b <= j)
            .map(({ s }) => s);
          const around = real
            .filter(({ a, b }) => a <= i && b >= j)
            .map(({ s }) => s);
          const floor = inside.length
            ? {
                min: Math.max(...inside.map((s) => s.fare_min)),
                max: Math.max(...inside.map((s) => s.fare_max)),
              }
            : undefined;
          const ceiling = around.length
            ? {
                min: Math.min(...around.map((s) => s.fare_min)),
                max: Math.min(...around.map((s) => s.fare_max)),
              }
            : undefined;
          await priceRide(
            from.id,
            to.id,
            corridor.mode,
            routeId,
            description,
            corridor.road,
            along,
            undefined,
            { floor, ceiling },
          );
        }
      }
    }
  }

  // A route left with fewer than two rides' worth of stops (every ride on it kept from a survey
  // elsewhere) is dropped, so no empty line is shown.
  const usedRoutes = new Set(segments.map((segment) => segment.route_id));
  routes = routes.filter((route) => usedRoutes.has(route.id));
  routeStops = routeStops.filter((stop) => usedRoutes.has(stop.route_id));

  // Nothing is written unless the whole network still passes every check the app makes.
  const { problems } = checkNetwork({
    stops,
    routes,
    route_stops: routeStops,
    segments,
  });
  if (problems.length > 0) {
    console.error("Nothing was written. The data would have these problems:");
    for (const problem of problems.slice(0, 10)) console.error(` - ${problem}`);
    return 1;
  }

  write("routes", routes);
  write("route-stops", routeStops);
  write("segments", segments);
  console.log(`Priced ${added.length} ride(s) with the fare rule:`);
  console.log(added.join("\n"));
  return 0;
}

// exitCode, not process.exit(): on Windows, exiting while a network request is closing crashes Node.
main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(
      error instanceof Error ? error.message : "Something went wrong.",
    );
    console.error("Nothing was written.");
    process.exitCode = 1;
  },
);
