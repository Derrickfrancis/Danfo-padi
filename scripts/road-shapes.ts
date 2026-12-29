// Fetches the road shape of every ride, so the map draws the trip along the streets instead of in
// straight lines between stops. Run it on your own computer, from the project folder:
//
//   npm run road-shapes            fetches shapes only for rides that do not have one yet
//   npm run road-shapes -- --all   fetches every shape again (do this after moving a stop's pin)
//
// It asks Google for the road a car would take between the two stops, and saves it in
// src/data/segment-shapes.json. Riders' phones never ask Google for this: the shapes ship with the app.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { RouteStop, Segment, Stop } from "../src/lib/domain";
import { distanceMeters, type Point } from "../src/lib/geo";
import { decodePolyline, encodePolyline } from "../src/lib/polyline";
import { driveShape, googleKey } from "./google";

// If the drive one way is this much longer than the drive back, a pin probably sits on the wrong
// side of a dual carriageway or flyover, and Google loops round to reach it. A bus would not do
// that, so the shape back, reversed, is used instead.
const LOOP_RATIO = 1.6;

// A shape this many times longer than a straight line still loops even after that, usually because
// pins on both sides of an expressway send the car round a flyover either way. The tidy-up below then
// tries the ride back and the line's stop-to-stop pieces, and if every one loops, draws it straight.
const MAX_SHAPE_RATIO = 2.5;
const MIN_CHECKED_METERS = 300;

const root = process.cwd();
const dataPath = (name: string) => join(root, "src/data", `${name}.json`);
const read = <T>(name: string): T =>
  JSON.parse(readFileSync(dataPath(name), "utf8")) as T;

function reversed(polyline: string): string | null {
  const points = decodePolyline(polyline);
  if (!points) return null;
  // Re-encode the points in the other order, using the same helper the app uses to read them.
  return encodePolyline(points.reverse());
}

async function main(): Promise<number> {
  const refetchAll = process.argv.includes("--all");
  const stops = read<Stop[]>("stops");
  const segments = read<Segment[]>("segments");
  let shapes: Record<string, string> = {};
  try {
    shapes = read<Record<string, string>>("segment-shapes");
  } catch {
    shapes = {};
  }

  const stopById = new Map(stops.map((stop) => [stop.id, stop]));
  const rides = segments.filter((segment) => segment.mode !== "walk");
  const key = googleKey();
  const drives = new Map<string, { polyline: string; meters: number }>();

  async function drive(fromId: string, toId: string) {
    const id = `${fromId}>${toId}`;
    const known = drives.get(id);
    if (known) return known;
    const from = stopById.get(fromId);
    const to = stopById.get(toId);
    if (!from || !to) throw new Error(`Unknown stop on a ride: ${from ? toId : fromId}`);
    const result = await driveShape(key, from, to);
    drives.set(id, result);
    return result;
  }

  let fetched = 0;
  let flipped = 0;
  for (const ride of rides) {
    // Trains follow the track, not a road: npm run official-rides draws them through their stations.
    if (ride.mode === "rail") continue;
    if (!refetchAll && shapes[ride.id]) continue;
    const there = await drive(ride.from_stop_id, ride.to_stop_id);
    const back = await drive(ride.to_stop_id, ride.from_stop_id);
    let polyline = there.polyline;
    if (there.meters > back.meters * LOOP_RATIO) {
      const flippedLine = reversed(back.polyline);
      if (flippedLine) {
        polyline = flippedLine;
        flipped += 1;
      }
    }
    shapes[ride.id] = polyline;
    fetched += 1;
  }

  const tidied = untangle(shapes, rides, stopById, read<RouteStop[]>("route-stops"));

  // Shapes for rides that no longer exist are dropped, and the file is kept in a stable order.
  const rideIds = new Set(rides.map((ride) => ride.id));
  const tidy = Object.fromEntries(
    Object.entries(shapes)
      .filter(([id]) => rideIds.has(id))
      .sort(([a], [b]) => a.localeCompare(b)),
  );
  writeFileSync(dataPath("segment-shapes"), `${JSON.stringify(tidy, null, 2)}\n`);
  console.log(
    `Saved road shapes for ${Object.keys(tidy).length} ride(s). Fetched ${fetched}` +
      (flipped > 0 ? `, ${flipped} using the drive back to avoid a loop` : "") +
      (tidied > 0 ? `. Redrew ${tidied} that still looped.` : "."),
  );
  return 0;
}

const lengthOf = (points: Point[]) =>
  points.reduce((sum, point, i) => (i === 0 ? 0 : sum + distanceMeters(points[i - 1], point)), 0);

// Redraws, without asking Google again, every ride whose shape is still a loop: the shape of the ride
// back reversed, or the shapes of the stops in between joined up, whichever is shortest, and a
// straight line between the two stops if those loop too.
function untangle(
  shapes: Record<string, string>,
  rides: Segment[],
  stopById: Map<string, Stop>,
  routeStops: RouteStop[],
): number {
  const rideBetween = new Map<string, Segment>();
  for (const ride of rides) rideBetween.set(`${ride.mode}|${ride.from_stop_id}|${ride.to_stop_id}`, ride);
  const orderOf = new Map<string, string[]>();
  for (const row of [...routeStops].sort((a, b) => a.sequence - b.sequence)) {
    const list = orderOf.get(row.route_id) ?? [];
    list.push(row.stop_id);
    orderOf.set(row.route_id, list);
  }
  const pointsOf = (id: string | undefined) =>
    id && shapes[id] ? decodePolyline(shapes[id]) : null;

  let redrawn = 0;
  for (const ride of rides) {
    if (ride.mode === "rail") continue;
    const from = stopById.get(ride.from_stop_id);
    const to = stopById.get(ride.to_stop_id);
    const current = pointsOf(ride.id);
    if (!from || !to || !current) continue;
    const straight = distanceMeters(from, to);
    const limit = straight * MAX_SHAPE_RATIO;
    if (straight < MIN_CHECKED_METERS || lengthOf(current) <= limit) continue;

    const candidates: Point[][] = [];
    const back = pointsOf(rideBetween.get(`${ride.mode}|${ride.to_stop_id}|${ride.from_stop_id}`)?.id);
    if (back) candidates.push([...back].reverse());
    const order = ride.route_id ? orderOf.get(ride.route_id) : undefined;
    const start = order?.indexOf(ride.from_stop_id) ?? -1;
    const end = order?.indexOf(ride.to_stop_id) ?? -1;
    if (order && start >= 0 && end > start + 1) {
      const joined: Point[] = [];
      for (let i = start; i < end; i += 1) {
        const piece = pointsOf(rideBetween.get(`${ride.mode}|${order[i]}|${order[i + 1]}`)?.id);
        if (!piece) {
          joined.length = 0;
          break;
        }
        joined.push(...(joined.length > 0 ? piece.slice(1) : piece));
      }
      if (joined.length > 0) candidates.push(joined);
    }
    const best = candidates
      .filter((points) => lengthOf(points) <= limit)
      .sort((a, b) => lengthOf(a) - lengthOf(b))[0];
    const line = best ?? [
      { lat: from.lat, lng: from.lng },
      { lat: to.lat, lng: to.lng },
    ];
    shapes[ride.id] = encodePolyline(line);
    redrawn += 1;
  }
  return redrawn;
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
