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
import { fareForTrip, rideMinutes } from "../src/lib/fare-rule";
import { distanceMeters } from "../src/lib/geo";
import { checkNetwork } from "../src/lib/network-checks";
import { driveTime, googleKey } from "./google";

// "vehicle" is optional: the name riders use when it is not the plain mode, such as "korope" for
// the small buses. It goes in the description, so riders know what to look for.
type Plan = {
  rides: {
    mode: "bus" | "keke";
    vehicle?: string;
    from: string;
    to: string;
  }[];
  corridors?: {
    mode: "bus" | "keke";
    vehicle?: string;
    stops: string[];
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
const MAX_SPEED_MPS = 40_000 / 3600;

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
  const drives = new Map<string, { seconds: number; meters: number }>();
  // One-way streets and flyovers can send a car on a long loop in one direction only, which a
  // danfo driver would not do. So both directions use the shorter of the two drives.
  async function shorterDrive(aId: string, bId: string) {
    const pairKey = [aId, bId].sort().join("|");
    const known = drives.get(pairKey);
    if (known) return known;
    const a = stopById.get(aId)!;
    const b = stopById.get(bId)!;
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
    along?: { seconds: number; meters: number }, // the distance along a corridor, when known
    mirror?: Segment, // the surveyed ride the other way, whose fare and time are copied
  ) {
    const segmentId = `seg_${mode}_${shortId(fromId)}_${shortId(toId)}`;
    const existing = segments.find((segment) => segment.id === segmentId);
    if (existing && existing.source !== "sample") {
      console.log(`Kept ${segmentId}: it has a ${existing.source} fare.`);
      return;
    }
    if (hasRealFare(fromId, toId, mode)) {
      console.log(`Kept the surveyed ${mode} from ${shortId(fromId)} to ${shortId(toId)}.`);
      return;
    }
    const drive = along ?? (await shorterDrive(fromId, toId));
    const time = mirror
      ? { min: mirror.time_min, max: mirror.time_max }
      : rideMinutes(drive.seconds);
    const fare = mirror
      ? { min: mirror.fare_min, max: mirror.fare_max }
      : fareForTrip({ km: drive.meters / 1000, minutes: time.min });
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
      (mirror ? " (copied from the surveyed ride back)" : "");
    added.push(
      `  ${description.padEnd(52)} ${(drive.meters / 1000).toFixed(1)} km  ${time.min}-${time.max} min  ${price}`,
    );
  }

  // How far the bus goes between two stops on a line. Google's direct drive is used, unless it is
  // so much longer than a straight line (LOOP_RATIO) that the car must be looping round a flyover or
  // the other carriageway. Then the line's other stops give the answer instead: from a stop further
  // back, the drive to the far stop minus the drive to the near one.
  async function alongLine(order: string[], i: number, j: number) {
    const a = stopById.get(order[i])!;
    const b = stopById.get(order[j])!;
    const straight = distanceMeters(a, b);
    const direct = await shorterDrive(a.id, b.id);
    if (direct.meters <= straight * LOOP_RATIO) return direct;
    const options: { seconds: number; meters: number }[] = [];
    for (let k = 0; k < order.length; k += 1) {
      if (k >= i && k <= j) continue; // only stops beyond either end help
      const near = k < i ? a.id : b.id;
      const far = k < i ? b.id : a.id;
      const toFar = await shorterDrive(order[k], far);
      const toNear = await shorterDrive(order[k], near);
      const meters = toFar.meters - toNear.meters;
      // Roads are never straight, and a bus does not average more than about 40 km/h here.
      if (meters < straight * 1.15 || meters >= direct.meters) continue;
      options.push({
        meters,
        seconds: Math.max(toFar.seconds - toNear.seconds, meters / MAX_SPEED_MPS),
      });
    }
    return options.reduce((best, o) => (o.meters < best.meters ? o : best), direct);
  }

  function setRoute(routeId: string, name: string, mode: "bus" | "keke", order: string[]) {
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
        console.log(`Kept the surveyed ${ride.mode} from ${shortId(fromId)} to ${shortId(toId)}.`);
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
      await priceRide(fromId, toId, ride.mode, routeId, description, undefined, surveyedBack);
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
          const along = await alongLine(order, i, j);
          await priceRide(from.id, to.id, corridor.mode, routeId, description, along);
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
