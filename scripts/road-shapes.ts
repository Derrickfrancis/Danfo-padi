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
import type { Segment, Stop } from "../src/lib/domain";
import { decodePolyline, encodePolyline } from "../src/lib/polyline";
import { driveShape, googleKey } from "./google";

// If the drive one way is this much longer than the drive back, a pin probably sits on the wrong
// side of a dual carriageway or flyover, and Google loops round to reach it. A bus would not do
// that, so the shape back, reversed, is used instead.
const LOOP_RATIO = 1.6;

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
      (flipped > 0 ? `, ${flipped} using the drive back to avoid a loop.` : "."),
  );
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
