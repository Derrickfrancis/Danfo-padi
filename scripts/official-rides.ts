// Adds the BRT and train rides in scripts/official-rides.json, at their published fixed fares.
//
//   npm run official-rides
//
// Only pairs of stops whose fare is published are added: a trip between two other stops on the same
// BRT route or train line is left out until its fare is known. Each ride is marked "official".
// BRT times come from Google's drive between the two stops. Train times come from the line's
// published end-to-end time, shared out by the distance between stations, and the map draws a train
// ride through its stations rather than along a road.
//
// It also adds the short walks between each of these stops and any stop within "walkMeters", so a
// trip can change from a train or BRT to a danfo or keke. Run it again after changing the fares or a
// pin, then run npm run road-shapes for the BRT map lines.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Route, RouteStop, Segment, Stop } from "../src/lib/domain";
import { rideMinutes } from "../src/lib/fare-rule";
import { distanceMeters } from "../src/lib/geo";
import { checkNetwork } from "../src/lib/network-checks";
import { encodePolyline } from "../src/lib/polyline";
import { driveTime, googleKey } from "./google";

type Fare = { from: string; to: string; fare: number };
type RailLine = {
  line: string;
  source: string;
  stations: string[];
  minutesEndToEnd: number;
  oneStopFare: number;
  zones: { name: string; stations: string[]; fare: number }[];
  pairs: Fare[];
};
type Plan = {
  checked: string;
  stops: Stop[];
  brt: { source: string; fares: Fare[] };
  rail: RailLine[];
  walkMeters: number;
  // Other stops that get the same short walks to the stops around them: bus stops added in areas
  // where a walk to a station or another line is the usual way to change.
  walkFrom?: string[];
};

const root = process.cwd();
const dataPath = (name: string) => join(root, "src/data", `${name}.json`);
const read = <T>(name: string): T =>
  JSON.parse(readFileSync(dataPath(name), "utf8")) as T;
const write = (name: string, value: unknown) =>
  writeFileSync(dataPath(name), `${JSON.stringify(value, null, 2)}\n`);

const shortId = (stopId: string) => stopId.replace(/^stop_/, "");
// Rides and walks this script owns, so a run replaces what the last run wrote.
const OWNED = /^seg_(brt|rail|walk)_/;
const OWNED_ROUTE = /^route_(brt|rail)_/;
// People walk about 75 m a minute, and streets are never straight.
const WALK_METERS_PER_MINUTE = 75;
const STREET_FACTOR = 1.3;

async function main(): Promise<number> {
  const plan = JSON.parse(
    readFileSync(join(root, "scripts/official-rides.json"), "utf8"),
  ) as Plan;
  let stops = read<Stop[]>("stops");
  const routes = read<Route[]>("routes").filter((r) => !OWNED_ROUTE.test(r.id));
  const routeStops = read<RouteStop[]>("route-stops").filter(
    (r) => !OWNED_ROUTE.test(r.route_id),
  );
  const segments = read<Segment[]>("segments").filter((s) => !OWNED.test(s.id));
  const shapes = read<Record<string, string>>("segment-shapes");

  // New stops are added; a stop already in the data keeps its own pin and name.
  const known = new Set(stops.map((stop) => stop.id));
  stops = [...stops, ...plan.stops.filter((stop) => !known.has(stop.id))];
  const stopById = new Map(stops.map((stop) => [stop.id, stop]));
  const name = (id: string) => stopById.get(id)!.name;
  const missing = [
    ...plan.brt.fares.flatMap((f) => [f.from, f.to]),
    ...plan.rail.flatMap((line) => line.stations),
  ].find((id) => !stopById.has(id));
  if (missing) {
    console.error(`Unknown stop in official-rides.json: ${missing}`);
    return 1;
  }

  const added: string[] = [];
  const ride = (
    mode: "brt" | "rail",
    routeId: string,
    from: string,
    to: string,
    fare: number,
    time: { min: number; max: number },
    description: string,
  ) => {
    segments.push({
      id: `seg_${mode}_${shortId(from)}_${shortId(to)}`,
      route_id: routeId,
      from_stop_id: from,
      to_stop_id: to,
      mode,
      description,
      time_min: time.min,
      time_max: time.max,
      fare_type: "fixed",
      fare_min: fare,
      fare_max: fare,
      source: "official",
      confidence: "high",
      verified_at: plan.checked,
    });
    added.push(`  ${description.padEnd(58)} ₦${fare}  ${time.min}-${time.max} min`);
  };

  // BRT: one route for each published pair, both ways.
  const key = googleKey();
  for (const fare of plan.brt.fares) {
    const there = await driveTime(key, stopById.get(fare.from)!, stopById.get(fare.to)!);
    const back = await driveTime(key, stopById.get(fare.to)!, stopById.get(fare.from)!);
    const time = rideMinutes(Math.min(there.seconds, back.seconds));
    for (const [from, to] of [
      [fare.from, fare.to],
      [fare.to, fare.from],
    ]) {
      const routeId = `route_brt_${shortId(from)}_${shortId(to)}`;
      const description = `${name(from)} to ${name(to)} (BRT)`;
      routes.push({ id: routeId, name: description, mode: "brt" });
      routeStops.push(
        { route_id: routeId, stop_id: from, sequence: 0 },
        { route_id: routeId, stop_id: to, sequence: 1 },
      );
      ride("brt", routeId, from, to, fare.fare, time, description);
    }
  }

  // Trains: one route each way through every station, and a ride for each pair with a published
  // fare: one stop, two stations in the same zone, or a pair the line lists.
  for (const line of plan.rail) {
    for (const order of [line.stations, [...line.stations].reverse()]) {
      const first = order[0];
      const last = order[order.length - 1];
      const routeId = `route_rail_${shortId(first)}_${shortId(last)}`;
      const lineName = `${line.line}, ${name(first)} to ${name(last)}`;
      routes.push({ id: routeId, name: lineName, mode: "rail" });
      order.forEach((stop_id, sequence) =>
        routeStops.push({ route_id: routeId, stop_id, sequence }),
      );
      // Distance along the line, station by station, to share out the end-to-end time.
      const along = [0];
      for (let i = 1; i < order.length; i += 1)
        along.push(
          along[i - 1] + distanceMeters(stopById.get(order[i - 1])!, stopById.get(order[i])!),
        );
      const total = along[along.length - 1];
      for (let i = 0; i < order.length; i += 1) {
        for (let j = i + 1; j < order.length; j += 1) {
          const from = order[i];
          const to = order[j];
          const listed = line.pairs.find(
            (p) => (p.from === from && p.to === to) || (p.from === to && p.to === from),
          );
          const zone = line.zones.find(
            (z) => z.stations.includes(from) && z.stations.includes(to),
          );
          const fare =
            listed?.fare ?? (j === i + 1 ? line.oneStopFare : zone?.fare);
          if (fare === undefined) continue; // not published: left out
          const minutes = Math.max(
            2,
            Math.round((line.minutesEndToEnd * (along[j] - along[i])) / total),
          );
          ride(
            "rail",
            routeId,
            from,
            to,
            fare,
            { min: minutes, max: minutes + 5 },
            `${name(from)} to ${name(to)} (${line.line} train)`,
          );
          // The map draws the ride through the stations it passes.
          shapes[`seg_rail_${shortId(from)}_${shortId(to)}`] = encodePolyline(
            order.slice(i, j + 1).map((id) => {
              const stop = stopById.get(id)!;
              return { lat: stop.lat, lng: stop.lng };
            }),
          );
        }
      }
    }
  }

  // Walks between each of these stops and the stops around it, so riders can change.
  const ours = new Set([...plan.stops.map((stop) => stop.id), ...(plan.walkFrom ?? [])]);
  let walks = 0;
  for (const a of stops) {
    for (const b of stops) {
      if (a.id === b.id || !(ours.has(a.id) || ours.has(b.id))) continue;
      const meters = distanceMeters(a, b);
      if (meters > plan.walkMeters) continue;
      const min = Math.max(1, Math.round((meters * STREET_FACTOR) / WALK_METERS_PER_MINUTE));
      segments.push({
        id: `seg_walk_${shortId(a.id)}_${shortId(b.id)}`,
        from_stop_id: a.id,
        to_stop_id: b.id,
        mode: "walk",
        description: `Walk from ${a.name} to ${b.name}`,
        time_min: min,
        time_max: min + 3,
        fare_type: "fixed",
        fare_min: 0,
        fare_max: 0,
        source: "sample",
        confidence: "sample",
      });
      walks += 1;
    }
  }

  const { problems } = checkNetwork({ stops, routes, route_stops: routeStops, segments });
  if (problems.length > 0) {
    console.error("Nothing was written. The data would have these problems:");
    for (const problem of problems.slice(0, 10)) console.error(` - ${problem}`);
    return 1;
  }
  const rideIds = new Set(segments.filter((s) => s.mode !== "walk").map((s) => s.id));
  write("stops", stops);
  write("routes", routes);
  write("route-stops", routeStops);
  write("segments", segments);
  write(
    "segment-shapes",
    Object.fromEntries(
      Object.entries(shapes)
        .filter(([id]) => rideIds.has(id))
        .sort(([a], [b]) => a.localeCompare(b)),
    ),
  );
  console.log(`Added ${added.length} BRT and train ride(s) at published fares, and ${walks} walk(s):`);
  console.log(added.join("\n"));
  return 0;
}

// exitCode, not process.exit(): on Windows, exiting while a network request is closing crashes Node.
main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : "Something went wrong.");
    console.error("Nothing was written.");
    process.exitCode = 1;
  },
);
