// Adds the rides listed in scripts/rule-rides.json to the route data, priced by the fare rule.
//
//   npm run price-rides
//
// For each ride it asks Google how long the drive takes, works out the fare with
// src/lib/fare-rule.ts, and writes the route, its two stops and the ride both ways. Every ride it
// writes is marked "sample", so riders see "Sample estimate, not yet verified". It never changes a
// ride that came from a survey or a rider report. Run it again after changing the rule or a pin.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Route, RouteStop, Segment, Stop } from "../src/lib/domain";
import { fareForMinutes, rideMinutes } from "../src/lib/fare-rule";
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
};

const root = process.cwd();
const dataPath = (name: string) => join(root, "src/data", `${name}.json`);
const read = <T>(name: string): T =>
  JSON.parse(readFileSync(dataPath(name), "utf8")) as T;
const write = (name: string, value: unknown) =>
  writeFileSync(dataPath(name), `${JSON.stringify(value, null, 2)}\n`);

const shortId = (stopId: string) => stopId.replace(/^stop_/, "");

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
  for (const ride of plan.rides) {
    const a = stopById.get(ride.from);
    const b = stopById.get(ride.to);
    if (!a || !b) {
      console.error(
        `Unknown stop in rule-rides.json: ${a ? ride.to : ride.from}`,
      );
      return 1;
    }
    // One-way streets and flyovers can send a car on a long loop in one direction only, which a
    // danfo driver would not do. So both directions use the shorter of the two drives.
    const there = await driveTime(key, a, b);
    const back = await driveTime(key, b, a);
    const drive = there.seconds <= back.seconds ? there : back;
    const time = rideMinutes(drive.seconds);
    const fare = fareForMinutes(time.min);

    for (const [fromId, toId] of [
      [ride.from, ride.to],
      [ride.to, ride.from],
    ]) {
      const from = stopById.get(fromId)!;
      const to = stopById.get(toId)!;
      const name = `${shortId(fromId)}_${shortId(toId)}`;
      const segmentId = `seg_${ride.mode}_${name}`;
      const routeId = `route_${ride.mode}_${name}`;

      const existing = segments.find((segment) => segment.id === segmentId);
      if (existing && existing.source !== "sample") {
        console.log(`Kept ${segmentId}: it has a ${existing.source} fare.`);
        continue;
      }

      const vehicle =
        ride.vehicle && /^[a-z ]{1,20}$/i.test(ride.vehicle)
          ? ` (${ride.vehicle})`
          : "";
      const description = `${from.name} to ${to.name}${vehicle}`;

      segments = segments.filter((segment) => segment.id !== segmentId);
      routes = routes.filter((route) => route.id !== routeId);
      routeStops = routeStops.filter((stop) => stop.route_id !== routeId);

      routes.push({ id: routeId, name: description, mode: ride.mode });
      routeStops.push(
        { route_id: routeId, stop_id: fromId, sequence: 0 },
        { route_id: routeId, stop_id: toId, sequence: 1 },
      );
      segments.push({
        id: segmentId,
        route_id: routeId,
        from_stop_id: fromId,
        to_stop_id: toId,
        mode: ride.mode,
        description,
        time_min: time.min,
        time_max: time.max,
        fare_type: "range",
        fare_min: fare,
        fare_max: fare,
        source: "sample",
        confidence: "sample",
      });
      added.push(
        `  ${description.padEnd(42)} ${(drive.meters / 1000).toFixed(1)} km  ${time.min}-${time.max} min  ₦${fare}`,
      );
    }
  }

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
