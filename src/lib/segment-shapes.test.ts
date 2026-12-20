import { describe, expect, it } from "vitest";
import segmentShapesJson from "../data/segment-shapes.json";
import segmentsJson from "../data/segments.json";
import stopsJson from "../data/stops.json";
import { distanceMeters } from "./geo";
import { decodePolyline } from "./polyline";

// This checks the REAL road shapes in src/data, the ones the map draws.
// If it fails after a stop was moved or a ride was added, run:  npm run road-shapes -- --all
const shapes = segmentShapesJson as Record<string, string>;
const stopById = new Map(stopsJson.map((stop) => [stop.id, stop]));
const rides = segmentsJson.filter((segment) => segment.mode !== "walk");

// Google starts a drive on the nearest road, which can be a little way from the pin.
const MAX_OFFSET_METERS = 150;

describe("the road shapes", () => {
  it("cover every ride", () => {
    const missing = rides.filter((ride) => !shapes[ride.id]).map((r) => r.id);
    expect(missing).toEqual([]);
  });

  it("start at the ride's first stop and end at its last, so the line does not wander off", () => {
    const problems: string[] = [];
    for (const ride of rides) {
      const points = decodePolyline(shapes[ride.id] ?? "");
      const from = stopById.get(ride.from_stop_id);
      const to = stopById.get(ride.to_stop_id);
      if (!points || points.length < 2 || !from || !to) {
        problems.push(`${ride.id}: no readable shape`);
        continue;
      }
      const startOff = distanceMeters(points[0], from);
      const endOff = distanceMeters(points[points.length - 1], to);
      if (startOff > MAX_OFFSET_METERS || endOff > MAX_OFFSET_METERS)
        problems.push(
          `${ride.id}: starts ${Math.round(startOff)} m and ends ${Math.round(endOff)} m from its stops`,
        );
    }
    expect(problems).toEqual([]);
  });

  it("have no shapes for rides that no longer exist", () => {
    const rideIds = new Set(rides.map((ride) => ride.id));
    expect(Object.keys(shapes).filter((id) => !rideIds.has(id))).toEqual([]);
  });
});
